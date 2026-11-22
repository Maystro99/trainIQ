import sys,json,threading
from pathlib import Path
from unittest.mock import patch
import requests
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'blackbox-tests'))
from scripts.live import BudgetRelay
from scripts.reporting import summary


def test_combined_statistics_exclude_unexecuted():
    result=summary([{'status':'PASS'},{'status':'FAIL'},{'status':'BLOCKED'},{'status':'SKIP'}])
    assert result['executed']==2 and result['pass_rate_percent']==50
    assert summary([{'status':'BLOCKED'}])['pass_rate_percent'] is None


def test_paid_request_budget_rejects_before_network():
    relay=BudgetRelay('synthetic-not-a-real-key',.00000001,.75,4.5)
    relay.start()
    try:
        with patch('requests.Session.post',side_effect=AssertionError('No upstream call permitted')):
            # Use the unpatched Session.request interface for the local request.
            response=requests.request('POST',relay.url+'responses',json={'model':'gpt-5.4-mini','max_output_tokens':1800,'input':'warm up'},timeout=5)
        assert response.status_code==429 and relay.requests==0
    finally:relay.close()


def test_live_relay_allows_only_one_forwarded_request():
    relay=BudgetRelay('synthetic-not-a-real-key',.05,.75,4.5)
    relay.start()
    class Fake:
        status_code=200
        content=b'{"usage":{"input_tokens":5,"output_tokens":5}}'
        def json(self):return json.loads(self.content)
    try:
        with patch('requests.Session.post',return_value=Fake()) as forward:
            payload={'model':'gpt-5.4-mini','max_output_tokens':1800,'input':'warm up'}
            first=requests.request('POST',relay.url+'responses',json=payload,timeout=5)
            second=requests.request('POST',relay.url+'responses',json=payload,timeout=5)
        assert first.status_code==200 and second.status_code==429
        assert forward.call_count==1 and relay.requests==1
        assert json.loads(forward.call_args.kwargs['data'])['service_tier']=='default'
        assert forward.call_args.kwargs['allow_redirects'] is False
        assert relay.estimated_max_cost<.05
    finally:relay.close()


def test_usage_counts_are_not_credentials():
    from framework.privacy import Redactor
    result=Redactor().clean({'usage':{'input_tokens':10,'output_tokens':20,'input_tokens_details':{'cached_tokens':3}},'token':'credential-value'})
    assert result['usage']['input_tokens']==10
    assert result['usage']['input_tokens_details']['cached_tokens']==3
    assert result['token']=='[REDACTED]'

def test_leaf_accessibility_nodes_are_found_without_element_truthiness():
    import xml.etree.ElementTree as ET
    from mobile.device import Device
    tree=ET.fromstring('<hierarchy><node text="Welcome back" class="android.widget.TextView"/></hierarchy>')
    device=object.__new__(Device)
    node=device.find('Welcome back',tree=tree)
    assert node is not None
    # A leaf Element is false in ElementTree; actual selectors must check identity.
    assert node.get('text')=='Welcome back'
    device.dump=lambda:tree
    device.wait('Welcome back',timeout=.01)

def test_accessibility_value_suffix_prefers_control_over_static_label():
    import xml.etree.ElementTree as ET
    from mobile.device import Device
    tree=ET.fromstring('<hierarchy><node text="Gender" class="android.widget.TextView" clickable="false"/><node content-desc="Gender, Select an option" class="android.view.View" clickable="true"/></hierarchy>')
    device=object.__new__(Device)
    node=device.find('Gender',tree=tree)
    assert node is not None and node.get('clickable')=='true'


def test_incremental_runner_returns_nonzero_for_blocked_device(tmp_path):
    import run_additional
    def blocked(env,results,selected=None):
        results.add('FIXTURE-UI','Framework fixture','Unavailable device',{},'Device available',{},'BLOCKED',mode='FRAMEWORK FIXTURE',reason='Synthetic unavailable device')
    with patch.object(sys,'argv',['run_additional.py','--report-dir',str(tmp_path),'--android']), \
         patch('scripts.environment.Environment.start',return_value=None), \
         patch('scripts.environment.Environment.close',return_value=[]), \
         patch('mobile.journeys.run',side_effect=blocked):
        code=run_additional.main()
    data=json.loads((tmp_path/'ANDROID_RERUN.json').read_text())
    assert code==2 and data['tests'][0]['status']=='BLOCKED'


def test_native_fill_targets_fields_after_keyboard_layout_changes():
    from mobile.device import Device
    class NativeField:
        def __init__(self): self.value=''
        def wait(self,timeout): return True
        def set_text(self,value): self.value=value
        def get_text(self): return self.value
    fields={'Current weight in kilograms':NativeField(),'Check-in note, optional':NativeField()}
    selectors=[]
    def automation(**selector):
        selectors.append(selector)
        return fields[selector['description']]
    device=object.__new__(Device)
    device.automation=automation;device.steps=[]
    device.command=lambda args: 'mInputShown=false'
    device.tap_node=lambda node: (_ for _ in ()).throw(AssertionError('Stale coordinate tapping must not be used to fill fields'))
    device.fill('Current weight in kilograms','77.5')
    device.fill('Check-in note, optional','UI persistence')
    assert device.read_field('Current weight in kilograms')=='77.5'
    assert device.read_field('Check-in note, optional')=='UI persistence'
    assert all(s['className']=='android.widget.EditText' for s in selectors)


def test_tap_waits_for_enabled_settled_control_and_taps_only_once():
    import xml.etree.ElementTree as ET
    from mobile.device import Device
    disabled=ET.fromstring('<node enabled="false" bounds="[20,20][40,40]"/>')
    moving=ET.fromstring('<node enabled="true" bounds="[20,40][40,60]"/>')
    settled=ET.fromstring('<node enabled="true" bounds="[20,80][40,100]"/>')
    frames=iter([disabled,disabled,moving,settled])
    device=object.__new__(Device);device.steps=[]
    device.find=lambda *args,**kwargs:next(frames,settled)
    taps=[];device.tap_node=lambda node:taps.append(node)
    clock=[0.0]
    with patch('mobile.device.time.monotonic',side_effect=lambda:clock[0]), \
         patch('mobile.device.time.sleep',side_effect=lambda seconds:clock.__setitem__(0,clock[0]+seconds)):
        device.tap('Send message')
    assert taps==[settled]
    assert clock[0]>=.55
    assert device.steps==[{'action':'tap','label':'Send message','settled_bounds':'[20,80][40,100]'}]


def test_keyboard_dismissal_waits_for_hidden_state_without_repeated_back():
    from mobile.device import Device
    device=object.__new__(Device);states=iter([True,True,False]);commands=[]
    def command(args):
        commands.append(args)
        return 'mInputShown='+str(next(states)).lower() if args[-1]=='input_method' else ''
    device.command=command
    with patch('mobile.device.time.sleep'):
        device.dismiss_keyboard()
    assert commands.count(['shell','input','keyevent','4'])==1
    assert commands[-1]==['shell','dumpsys','input_method']
