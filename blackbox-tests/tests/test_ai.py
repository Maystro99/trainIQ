import pytest
from framework.cases import Case as C, matrix

CASES = [
    C("AI-001","KITO AI","Valid fitness question yields nonempty reply",{"message":"How can I warm up before my workout?","utc_offset_minutes":180},"200 Chatbot nonempty string; user and assistant history persisted","valid","Positive / end-to-end",mode="API + simulated AI or explicit live mode"),
    C("AI-002","KITO AI","External provider outage preserves input",{"message":"[bb:upstream-error] How should I warm up?"},"502 generic error; user message remains in history; no assistant reply","provider-failure","Fault injection",mode="SIMULATED AI"),
    C("AI-003","KITO AI","Empty provider output is handled",{"message":"[bb:empty-reply] Give a fitness tip"},"502; no empty assistant message saved","provider-failure","Fault injection",mode="SIMULATED AI"),
    C("AI-004","KITO AI","Incomplete provider output is handled",{"message":"[bb:incomplete] Give a fitness tip"},"502; no incomplete assistant message saved","provider-failure","Fault injection",mode="SIMULATED AI"),
    C("AI-005","KITO AI","Live OpenAI integration",{"message":"Suggest one general warm-up habit."},"200 nonempty Chatbot reply from live provider","live","Positive",mode="LIVE OpenAI only"),
    C("AI-006","KITO AI","History uses exclusive cursor and chronological output",{"limit":2},"Two chronological latest messages; older non-overlapping page","paging","Boundary value",mode="SIMULATED AI"),
    C("AI-007","KITO AI","Hourly quota rejects the 31st message",{"message_count":31},"First 30 accepted, 31st returns 429 and Retry-After=3600","quota","Boundary value",mode="SIMULATED AI"),
    C("AI-008","KITO AI","Accept 2000 Unicode characters",{"message":"健"*2000},"200 with nonempty structured reply","valid","Boundary value",mode="SIMULATED AI"),
]
INVALID = [{},{"message":""},{"message":" \n\t "},{"message":42},{"message":"a"*2001},
    {"message":"\u200b"},{"message":"bad\x01control"},{"message":"hello","unexpected":1},
    {"message":"hello","utc_offset_minutes":-721},{"message":"hello","utc_offset_minutes":841}]
CASES += [C(f"AI-{i:03}","KITO AI","Reject invalid chat message/payload",payload,"400; no message persisted","invalid","Boundary value / equivalence partitioning") for i,payload in enumerate(INVALID,101)]
CASES += [C(f"AI-{i:03}","KITO AI","Reject invalid chat history pagination",payload,"400","invalid-history","Boundary value") for i,payload in enumerate(({"limit":0},{"limit":101},{"before":-1}),201)]

@matrix(CASES)
def test_ai(case, factory, runtime):
    action = case.action
    if action == "live" and runtime.ai_mode != "live":
        pytest.skip("Live OpenAI not selected; run --ai live with TRAINIQ_BLACKBOX_OPENAI_KEY")
    if case.mode == "SIMULATED AI" and runtime.ai_mode != "simulated":
        pytest.skip("Fault injection/quota/length exercises only run against the labeled simulated provider")
    a = factory.verified(profile=action in {"valid","live","paging","quota","provider-failure"})
    if action == "invalid":
        assert a.api.call("POST","/api/chat",case.inputs).status_code == 400
        assert a.api.get("/api/chat","Chatbot") == []
    elif action == "invalid-history":
        assert a.api.call("QUERY","/api/chat",case.inputs).status_code == 400
    elif action == "provider-failure":
        r = a.api.call("POST","/api/chat",case.inputs)
        assert r.status_code == 502
        assert "message was saved" in r.json()["Chatbot"]
        messages = a.api.get("/api/chat","Chatbot")
        assert len(messages) == 1 and messages[0]["sender"] == "user"
        assert messages[0]["message"] == case.inputs["message"]
    elif action == "paging":
        for n in range(2):
            assert a.api.call("POST","/api/chat",{"message":f"Warm-up question {n}"}).status_code == 200
        first = a.api.get("/api/chat","Chatbot",{"limit":2})
        older = a.api.get("/api/chat","Chatbot",{"limit":2,"before":first[0]["id"]})
        assert len(first) == len(older) == 2
        ids = [m["id"] for m in older+first]
        assert ids == sorted(set(ids))
    elif action == "quota":
        for n in range(30):
            assert a.api.call("POST","/api/chat",{"message":f"Fitness question {n}"}).status_code == 200
        r = a.api.call("POST","/api/chat",{"message":"Fitness question 31"})
        assert r.status_code == 429 and r.headers.get("Retry-After") == "3600"
        assert len(a.api.get("/api/chat","Chatbot",{"limit":100})) == 60
    else:
        r = a.api.call("POST","/api/chat",case.inputs)
        assert r.status_code == 200, f"AI request expected 200, got {r.status_code}"
        reply = r.json()["Chatbot"]
        assert isinstance(reply,str) and reply.strip()
        messages = a.api.get("/api/chat","Chatbot")
        assert [m["sender"] for m in messages] == ["user","assistant"]
        assert messages[0]["message"] == case.inputs["message"]
        assert messages[1]["message"] == reply
        assert all({"id","sender","message","created_at"} <= m.keys() for m in messages)
