import time
from framework.client import Factory,Account
from .device import Device

SCENARIOS={
 'UI-001':('Registration through workout/progress/logout','Register → SMTP code → Verify UI → Login → four profile steps → Plan/exercises → record workout → Progress → logout'),
 'UI-002':('Weight persistence after app restart','Login → enter 77.5 kg → force-stop/relaunch → login again → verify saved weight in UI'),
 'UI-003':('KITO reply and service-error handling','Login → KITO → send fitness question → observe simulated reply → send upstream-error trigger → observe user-facing failure'),
 'UI-004':('Invalid registration and incorrect login','Open registration → invalid submit → field error → login incorrect credentials → error'),
 'UI-006':('Exercise library and guide','Login → Plan → Exercise library → select catalog exercise → read technique guide → return to Plan'),
 'UI-005':('Backend network-link failure and recovery','Login → interrupt backend tunnel and stop owned server to close existing keepalive streams → open Profile → error/retry → restart/restore link → retry → profile renders'),
}

def run(env,results,selected=None):
    device=Device(env,results);factory=Factory(env.runtime)
    try:
        device.setup()
    except KeyboardInterrupt:
        device.close();raise
    except Exception as exc:
        reason='Android bootstrap unavailable: '+env.runtime.redactor.text(str(exc))
        for ident,(objective,steps) in SCENARIOS.items():
            if selected and ident not in selected:continue
            results.add(ident,'Android UI',objective,steps,'Actual UI journey completes with declared saved data/errors',{'bootstrap_reason':reason},'BLOCKED',mode='ANDROID UI',reason=reason)
        device.close();return
    def reset():
        device.command(['shell','am','force-stop','host.exp.exponent']);device.launch()
        deadline=time.monotonic()+75
        while time.monotonic()<deadline:
            tree=device.dump()
            overlay=next((device.find(label,tree=tree) for label in ('Continue','Got it','Close') if device.find(label,tree=tree) is not None),None)
            if overlay is not None:device.tap_node(overlay)
            elif device.find('Welcome back',tree=tree) is not None:return
            focus=next((line for line in device.command(['shell','dumpsys','window']).splitlines() if 'mCurrentFocus=' in line),'')
            if 'host.exp.exponent' not in focus:device.launch()
            time.sleep(1)
        raise AssertionError('Fresh app launch did not render Login after dismissing runtime overlays')
    def login(account):
        reset();device.fill('Username',account.username);device.fill('Password',account.password);device.tap('Sign in');device.wait('Profile',timeout=45)
    def invalid():
        reset();device.tap('Create an account');device.tap('Create account')
        device.wait('Your username needs',contains=True)
        device.tap('Already have an account? Sign in')
        device.fill('Username','bbabsentaccount');device.fill('Password','Incorrect9!');device.tap('Sign in')
        device.wait('Incorrect username or password',contains=True)
        return {'visible_validation_and_login_errors':True,'actions':list(device.steps)}
    def complete():
        reset();a=Account(env.runtime)
        device.tap('Create an account')
        device.fill('Username',a.username);device.fill('Email',a.email);device.fill('Password',a.password);device.tap('Create account')
        device.wait('Check your inbox');code=factory.code(a)
        device.fill('Verification code',code);device.tap('Verify');device.wait('Welcome back')
        device.fill('Username',a.username);device.fill('Password',a.password);device.tap('Sign in')
        device.wait('Age (years)',timeout=45)
        device.fill('Age (years)','30');device.tap('Gender');device.tap('Male');device.tap('Next')
        device.fill('Height (cm)','180');device.fill('Current weight (kg)','80');device.fill('Body fat (%)','20');device.tap('Next')
        device.tap('Fitness goal');device.tap('Lose weight');device.fill('Target weight (kg)','75');device.tap('Next')
        device.tap('Training location');device.tap('Gym');device.tap('Activity level');device.tap('Moderate',contains=True)
        device.tap('Training days per week');device.tap('3 days');device.tap('Create profile');device.wait('Profile',timeout=45)
        device.tap('Plan');device.wait('Monday',contains=True);device.tap('Monday',contains=True);device.tap('View workout')
        device.wait('Log completed workout');device.tap('Log completed workout');device.fill('Workout duration in minutes','45')
        device.fill('Workout note','UI controlled session');device.tap('Save completed workout');device.wait('Workout saved.',contains=True)
        device.tap('Close');device.tap('Progress');device.wait('Your progress')
        device.tap('Profile');device.tap('Sign out');device.wait('Welcome back')
        return {'all_actions_through_actual_UI':True,'email_code_source':'local SMTP HTTP mailbox','logged_workout_confirmation_visible':True,'logout_returned_to_login':True,'actions':list(device.steps)}
    def weight():
        a=factory.verified(profile=True);login(a)
        device.tap('Progress');device.tap('Log weight');device.fill('Current weight in kilograms','77.5')
        device.fill('Check-in note, optional','UI persistence')
        assert device.read_field('Current weight in kilograms')=='77.5', 'Weight input changed while editing the note'
        assert device.read_field('Check-in note, optional')=='UI persistence', 'Note did not reach the note field'
        device.tap('Save check-in');device.wait('Weight trend in kilograms, 77.5 kilograms',contains=True)
        login(a);device.tap('Progress');device.wait('Weight trend in kilograms, 77.5 kilograms',contains=True)
        return {'weight_visible_after_process_restart_and_reauthentication':77.5,'account_setup':'API prerequisite only; all measured journey interactions use UI','actions':list(device.steps)}
    def coach():
        a=factory.verified(profile=True);login(a);device.tap('KITO');device.wait('Message KITO')
        device.fill('Message KITO','How can I warm up?');device.tap('Send message')
        # Android exposes the placeholder as text for an empty input. The visible
        # character counter confirms Send cleared the draft before awaiting AI.
        device.wait('0 of 2000 characters',timeout=10)
        device.wait('Simulated fitness guidance',contains=True,timeout=45)
        device.fill('Message KITO','[bb:upstream-error] Another warm-up question');device.tap('Send message')
        device.wait('0 of 2000 characters',timeout=10)
        device.wait('couldn',contains=True,timeout=45)
        return {'simulated_reply_rendered':True,'provider_failure_rendered':True,'provider':'SIMULATED','actions':list(device.steps)}
    def library():
        a=factory.verified(profile=True)
        exercise=a.api.get('/api/exercise','Exercises',{'muscle_group':'Chest','steps':1})[0]
        login(a);device.tap('Plan');device.tap('Explore the exercise library');device.wait('Exercise library')
        device.tap('View '+exercise['Name']);device.wait('How to do it')
        device.tap('Close');device.tap('Back to your plan');device.wait('Monday',contains=True)
        return {'catalog_and_guide_rendered':True,'exercise_name':exercise['Name'],'expected_name_source':'API prerequisite; every measured navigation/guide interaction used the actual UI','actions':list(device.steps)}
    def network():
        a=factory.verified(profile=True);login(a)
        port=env.runtime.base_url.rsplit(':',1)[1]
        device.command(['reverse','--remove','tcp:'+port])
        env.process.terminate();env.process.wait(timeout=15);env.log_thread.join(timeout=5);env.process.stdout.close()
        try:
            device.tap('Profile');device.wait('Try again',timeout=45)
        finally:
            env.restart()
            device.command(['reverse','tcp:'+port,'tcp:'+port])
        device.tap('Try again');device.wait('About you',timeout=45)
        return {'backend_link_interrupted':True,'owned_backend_stopped_to_close_keepalive_streams':True,'metro_link_retained':True,'error_then_retry_recovered':True,'actions':list(device.steps)}
    try:
        for ident,fn in [('UI-004',invalid),('UI-001',complete),('UI-002',weight),('UI-003',coach),('UI-005',network),('UI-006',library)]:
            if selected and ident not in selected:continue
            device.steps=[]
            objective,steps=SCENARIOS[ident]
            results.check(ident,'Android UI',objective,steps,'Journey produces expected UI data, validation/error and navigation',fn,mode='ANDROID UI / REAL BACKEND / SIMULATED SMTP-AI')
            results.artifacts.setdefault('android_cases',{})[ident]={'actions':list(device.steps),'last_hierarchy':results.artifacts.get('last_android_hierarchy')}

    finally:device.close()
