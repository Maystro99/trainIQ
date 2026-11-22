"""Android UIAutomator via adb. No app functions or HTTP requests substitute for UI actions."""
import json,os,re,secrets,shutil,subprocess,tempfile,time,urllib.request,xml.etree.ElementTree as ET
from pathlib import Path
from framework.environment import free_port

ROOT=Path(__file__).resolve().parents[2]

class Device:
    def __init__(self,env,results):
        self.env=env;self.results=results
        self.sdk=Path(os.environ.get('ANDROID_SDK_ROOT') or os.environ.get('ANDROID_HOME') or Path.home()/'Android/Sdk')
        self.adb=self.sdk/'platform-tools/adb';self.emulator=self.sdk/'emulator/emulator'
        self.directory=None;self.process=None;self.metro=None;self.serial=None;self.log=None
        self.steps=[]
        self.automation=None

    def command(self,args,timeout=40):
        r=subprocess.run([str(self.adb),'-s',self.serial,*args],capture_output=True,text=True,timeout=timeout)
        if r.returncode:raise RuntimeError(self.env.runtime.redactor.text((r.stderr or r.stdout)[-1000:]))
        return r.stdout

    def setup(self):
        if not self.adb.exists() or not self.emulator.exists():raise RuntimeError('Android SDK adb/emulator missing; set ANDROID_SDK_ROOT')
        templates=sorted((Path.home()/'.android/avd').glob('*.avd/config.ini'))
        if not templates:raise RuntimeError('No AVD template; install an x86_64 system image and create an AVD')
        storage=ROOT/'testing/.runtime';storage.mkdir(parents=True,exist_ok=True)
        self.directory=tempfile.TemporaryDirectory(prefix='trainiq-ui-',dir=storage)
        base=Path(self.directory.name);home=base/'avds';home.mkdir();avd=home/'TrainIQ_QA.avd';avd.mkdir()
        template=next((p for p in templates if 'Pixel_7' in str(p)),templates[0])
        lines={}
        for line in template.read_text().splitlines():
            if '=' in line:
                key,value=line.split('=',1);lines[key]=value
        lines={key:value for key,value in lines.items() if key.startswith(('hw.','tag.','runtime.')) or key in {'abi.type','image.sysdir.1','target','PlayStore.enabled','vm.heapSize'}}
        lines.update(AvdId='TrainIQ_QA',**{'avd.ini.displayname':'TrainIQ isolated QA','hw.sdCard':'no','disk.dataPartition.size':'2G','hw.ramSize':'1536','hw.cpu.ncore':'2','fastboot.forceColdBoot':'yes'})
        (avd/'config.ini').write_text('\n'.join(f'{k}={v}' for k,v in lines.items())+'\n')
        (home/'TrainIQ_QA.ini').write_text(f'avd.ini.encoding=UTF-8\npath={avd}\ntarget={lines.get("target","android-37.2")}\n')
        # Even port required by Android; avoid already-connected/emulator ports.
        devices=subprocess.check_output([str(self.adb),'devices'],text=True)
        port=next(p for p in range(5582,5610,2) if f'emulator-{p}' not in devices)
        self.serial=f'emulator-{port}'
        settings={**os.environ,'ANDROID_AVD_HOME':str(home),'ANDROID_SDK_ROOT':str(self.sdk)}
        self.log=(base/'emulator.log').open('w+')
        self.process=subprocess.Popen([str(self.emulator),'-avd','TrainIQ_QA','-port',str(port),'-no-window','-no-audio','-no-boot-anim','-no-snapshot','-gpu','swiftshader'],env=settings,stdout=self.log,stderr=subprocess.STDOUT)
        deadline=time.monotonic()+150
        while time.monotonic()<deadline:
            if self.process.poll() is not None:
                self.log.flush();self.log.seek(0)
                raise RuntimeError('Temporary emulator exited: '+self.log.read()[-1600:])
            try:
                if self.command(['shell','getprop','sys.boot_completed'],timeout=8).strip()=='1':break
            except Exception:pass
            time.sleep(2)
        else:raise RuntimeError('Temporary emulator boot did not finish within 150 seconds')
        for name in ('window_animation_scale','transition_animation_scale','animator_duration_scale'):
            self.command(['shell','settings','put','global',name,'0'])
        self.command(['shell','input','keyevent','82'])
        size=re.search(r'(\d+)x(\d+)',self.command(['shell','wm','size']))
        self.screen_size=(int(size.group(1)),int(size.group(2))) if size else (1080,2400)
        # Acquire matching runtime from Expo's version metadata; do not downgrade the app to make tests pass.
        cache=Path.home()/'.expo/android-apk-cache';cache.mkdir(parents=True,exist_ok=True)
        configured=os.environ.get('TRAINIQ_EXPO_GO_APK')
        cached=sorted(cache.glob('Expo-Go-58.*.apk'))
        if configured or cached:
            apk=Path(configured) if configured else cached[-1]
            version={'androidClientVersion':'installed APK; runtime compatibility checked by actual app rendering'}
        else:
            with urllib.request.urlopen('https://exp.host/--/api/v2/versions',timeout=20) as response:versions=json.load(response)
            version=versions.get('data',versions)['sdkVersions']['58.0.0']
            apk=cache/f'Expo-Go-{version["androidClientVersion"]}.apk'
        if not apk.exists():
            partial=base/'expo-go-download.apk'
            with urllib.request.urlopen(version['androidClientUrl'],timeout=60) as source,partial.open('wb') as target:
                while chunk:=source.read(1024*1024):target.write(chunk)
            shutil.copyfile(partial,apk)
        for attempt in range(3):
            try:
                self.command(['install','--no-streaming','-r',str(apk)],timeout=150)
                break
            except Exception:
                if attempt==2:raise
                time.sleep(5)
        import uiautomator2
        os.environ['ADBUTILS_ADB_PATH']=str(self.adb)
        self.automation=uiautomator2.connect(self.serial)
        package_info=self.command(['shell','dumpsys','package','host.exp.exponent'])
        match=re.search(r'versionName=([^\s]+)',package_info)
        if match:version['androidClientVersion']=match.group(1)
        project=base/'app';project.mkdir()
        for name in ('App.tsx','index.ts','package.json','app.json','tsconfig.json'):
            shutil.copyfile(ROOT/'frontend'/name,project/name)
        shutil.copytree(ROOT/'frontend/pkg',project/'pkg')
        (project/'node_modules').symlink_to(ROOT/'frontend/node_modules',target_is_directory=True)
        (project/'pkg/global/variables.ts').write_text(f'export const API_URL = "{self.env.runtime.base_url}/api";\n')
        (project/'metro.config.js').write_text("const {getDefaultConfig}=require('expo/metro-config');const c=getDefaultConfig(__dirname);c.watchFolders=["+json.dumps(str(ROOT/'frontend'))+"];c.resolver.nodeModulesPaths=["+json.dumps(str(ROOT/'frontend/node_modules'))+"];module.exports=c;\n")
        self.metro_port=free_port()
        self.metro_log=(base/'metro.log').open('w+')
        self.metro=subprocess.Popen(['node',str(ROOT/'frontend/node_modules/expo/bin/cli'),'start','--localhost','--port',str(self.metro_port)],cwd=project,
            env={**settings,'CI':'1','EXPO_NO_TELEMETRY':'1','EXPO_OFFLINE':'1'},stdout=self.metro_log,stderr=subprocess.STDOUT,start_new_session=True)
        for port in (self.metro_port,int(self.env.runtime.base_url.rsplit(':',1)[1])):
            self.command(['reverse',f'tcp:{port}',f'tcp:{port}'])
        deadline=time.monotonic()+120
        while time.monotonic()<deadline:
            if self.metro.poll() is not None:
                self.metro_log.seek(0);raise RuntimeError('Expo/Metro startup failed: '+self.metro_log.read()[-800:])
            try:
                with urllib.request.urlopen(f'http://127.0.0.1:{self.metro_port}/status',timeout=3) as response:
                    if b'packager-status:running' in response.read():break
            except Exception:pass
            time.sleep(1)
        self.launch()
        # A real app Login screen is required before any UI case can pass.
        for _ in range(45):
            tree=self.dump()
            for label in ('Continue','Got it','OK','Allow','Close'):
                node=self.find(label,tree=tree)
                if node is not None:self.tap_node(node);break
            else:
                if self.find('Welcome back',tree=tree) is not None:break
            focus=next((line for line in self.command(['shell','dumpsys','window']).splitlines() if 'mCurrentFocus=' in line),'')
            if 'host.exp.exponent' not in focus:self.launch()
            time.sleep(2)
        else:
            self.metro_log.seek(0)
            raise RuntimeError('Compatible Expo runtime did not render Login; '+self.env.runtime.redactor.text(self.metro_log.read()[-1000:]))
        evidence=self.results.directory/'evidence';evidence.mkdir(exist_ok=True)
        with (evidence/'ANDROID_LOGIN.png').open('wb') as screen:
            subprocess.run([str(self.adb),'-s',self.serial,'exec-out','screencap','-p'],stdout=screen,check=True,timeout=20)
        self.results.artifacts['android_login_screenshot']='evidence/ANDROID_LOGIN.png'
        self.results.artifacts['android_environment']={'serial':self.serial,'sdk_image':lines.get('image.sysdir.1'),'expo_go_version':version['androidClientVersion'],
            'android_release':self.command(['shell','getprop','ro.build.version.release']).strip(),'isolated_avd':True,'app_config_override':'API_URL only in temporary source copy; application business logic unchanged'}

    def launch(self):
        output=self.command(['shell','am','start','-W','-a','android.intent.action.VIEW','-d',f'exp://127.0.0.1:{self.metro_port}','-p','host.exp.exponent'],timeout=60)
        self.results.artifacts.setdefault('android_launch_attempts',[]).append(self.env.runtime.redactor.text(output))
        time.sleep(2)

    def dump(self):
        last_error=None
        for _ in range(4):
            try:
                raw=self.automation.dump_hierarchy(compressed=True,pretty=False)
                root=ET.fromstring(raw)
                self.results.artifacts['last_android_hierarchy']=self.env.runtime.redactor.text(raw)
                return root
            except Exception as exc:
                last_error=type(exc).__name__
                time.sleep(.5)
        raise RuntimeError('Could not obtain a fresh Android hierarchy: '+str(last_error))

    def find(self,label,tree=None,contains=False,editable=False):
        tree=tree if tree is not None else self.dump()
        nodes=[]
        for n in tree.iter('node'):
            attrs=n.attrib
            if editable and not attrs.get('class','').endswith('EditText'):continue
            if any((label in attrs.get(key,'') if contains else (label==attrs.get(key,'') or (key=='content-desc' and attrs.get(key,'').startswith(label+', ')))) for key in ('text','content-desc')):
                nodes.append(n)
        # Prefer accessibility-labelled actionable controls over duplicate visible labels.
        return next((n for n in nodes if n.get('clickable')=='true'),nodes[0] if nodes else None)

    def tap_node(self,node):
        numbers=[int(v) for v in re.findall(r'\d+',node.get('bounds',''))]
        if len(numbers)!=4:raise AssertionError('UI node has no usable bounds')
        x1,y1,x2,y2=numbers
        self.command(['shell','input','tap',str((x1+x2)//2),str((y1+y2)//2)])
        time.sleep(.35)

    def tap(self,label,contains=False):
        node=None
        for _ in range(7):
            node=self.find(label,contains=contains)
            if node is not None:break
            self.scroll()
        if node is None:raise AssertionError('UI control not found: '+label)
        # Keyboard dismissal and React updates can move or enable a control after
        # the first hierarchy dump. Wait for a fresh, enabled target to settle;
        # never retry the actual tap (Send could otherwise create duplicates).
        deadline=time.monotonic()+10
        previous=None;stable_since=None
        while time.monotonic()<deadline:
            node=self.find(label,contains=contains)
            bounds=node.get('bounds') if node is not None and node.get('enabled')!='false' else None
            now=time.monotonic()
            if bounds and bounds==previous:
                if now-stable_since>=.35:
                    self.tap_node(node)
                    self.steps.append({'action':'tap','label':label,'settled_bounds':bounds})
                    return
            else:
                previous=bounds;stable_since=now if bounds else None
            time.sleep(.1)
        raise AssertionError('UI control did not become enabled and stable: '+label)

    def wait(self,label,timeout=30,contains=False):
        deadline=time.monotonic()+timeout
        while time.monotonic()<deadline:
            if self.find(label,contains=contains) is not None:return
            time.sleep(.5)
        raise AssertionError('UI did not show expected label: '+label)

    def input_field(self,label,timeout=10):
        # Resolve the native editable by accessibility identity at action time.
        # Coordinates can become stale when the keyboard moves a compact sheet.
        field=self.automation(description=label,className='android.widget.EditText')
        if not field.wait(timeout=timeout):
            raise AssertionError('Editable field not found: '+label)
        return field

    def read_field(self,label):
        return self.input_field(label).get_text()

    def dismiss_keyboard(self):
        def shown():return 'mInputShown=true' in self.command(['shell','dumpsys','input_method'])
        if not shown():return
        self.command(['shell','input','keyevent','4'])
        deadline=time.monotonic()+5
        while time.monotonic()<deadline:
            if not shown():return
            time.sleep(.1)
        raise AssertionError('Android keyboard did not finish dismissing')

    def fill(self,label,value):
        field=self.input_field(label)
        field.set_text(value)
        # Verify read-back for ordinary fields. Password contents remain masked.
        if label!='Password' and field.get_text()!=value:
            raise AssertionError('Native input did not retain supplied value for '+label)
        self.dismiss_keyboard()
        self.steps.append({'action':'fill','field':label,'value':'[REDACTED]' if label in ('Username','Email','Password','Verification code') else value})

    def scroll(self):
        width,height=self.screen_size
        self.command(['shell','input','swipe',str(width//2),str(int(height*.78)),str(width//2),str(int(height*.27)),'450'])
        time.sleep(.5)

    def close(self):
        if self.metro:
            import signal
            try:os.killpg(self.metro.pid,signal.SIGTERM);self.metro.wait(timeout=10)
            except (ProcessLookupError,subprocess.TimeoutExpired):
                try:os.killpg(self.metro.pid,signal.SIGKILL)
                except ProcessLookupError:pass
            self.metro_log.close()
        if self.process:
            try:
                if self.process.poll() is None:self.command(['emu','kill'],timeout=10)
            except Exception:self.process.terminate()
            try:self.process.wait(timeout=15)
            except subprocess.TimeoutExpired:self.process.kill();self.process.wait()
            self.log.close()
        if self.directory:self.directory.cleanup()
