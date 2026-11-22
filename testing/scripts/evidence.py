import json,time,traceback
from datetime import datetime
from zoneinfo import ZoneInfo


def now():
    return datetime.now(ZoneInfo('Asia/Bahrain')).isoformat(timespec='milliseconds')

class Results:
    def __init__(self,directory,runtime):
        self.directory=directory
        self.runtime=runtime
        self.records=[]
        self.artifacts={}

    def add(self,id,feature,objective,steps,expected,actual,status,duration=0,timestamp=None,mode='INTEGRATION',reason=''):
        record=dict(id=id,feature=feature,objective=objective,input_data=steps,expected_output=expected,
            actual_output=actual,status=status.upper(),duration_seconds=round(duration,6),
            execution_timestamp=timestamp or now(),evidence_location=f'TEST_RESULTS.json#case={id}',
            mode=mode,failure_explanation=reason)
        self.records.append(self.runtime.redactor.clean(record))
        return record

    def check(self,id,feature,objective,steps,expected,function,mode='DATABASE INTEGRATION'):
        import pytest
        start=time.monotonic();stamp=now();self.runtime.evidence=[]
        self.runtime.phase='ui_prerequisite' if mode.startswith('ANDROID UI') else 'integration'
        try:
            actual=function()
            self.add(id,feature,objective,steps,expected,dict(observation=actual,http=list(self.runtime.evidence)), 'PASS',time.monotonic()-start,stamp,mode)
            print(f'{id} PASS',flush=True)
        except pytest.skip.Exception as exc:
            self.add(id,feature,objective,steps,expected,list(self.runtime.evidence),'BLOCKED',time.monotonic()-start,stamp,mode,str(exc))
            print(f'{id} BLOCKED',flush=True)
        except Exception as exc:
            self.add(id,feature,objective,steps,expected,list(self.runtime.evidence),'FAIL',time.monotonic()-start,stamp,mode,type(exc).__name__+': '+str(exc))
            print(f'{id} FAIL: {self.runtime.redactor.text(str(exc))}',flush=True)

    def import_api(self,records):
        for record in records:
            record={**record,'status':record['status'].upper(),'mode':'API / '+record['mode'],
                    'evidence_location':f'TEST_RESULTS.json#case={record["id"]}'}
            self.records.append(self.runtime.redactor.clean(record))
