"""Offline ACP v1 test double. No model, network, shell, or generic file tools."""
from hashlib import sha256
import json
from pathlib import Path
import re
import sys
import uuid

# The harness supplies a private root, not an arbitrary project from the prompt.
root = Path(sys.argv[1]).resolve(strict=True)
sessions = {}
model = "academy-test"
task = "Подготовь сценарий проверки заполненного поля."
expected = "Добавь сценарий проверки пустого поля и укажи ожидаемый результат"


def send(**msg):
    print(json.dumps({"jsonrpc": "2.0", **msg}, ensure_ascii=False), flush=True)


def turn(sid, prompt):
    cwd = sessions[sid]
    if cwd.parent != root / "workspace" or cwd.name != str(uuid.UUID(cwd.name)):
        raise ValueError("unexpected workspace")
    match = re.search(r"\.hgsdlc/nodes/checks/attempt-([12])/step-summary\.json", prompt)
    if not match:
        raise ValueError("unknown attempt")
    attempt = int(match[1])
    folder = cwd / ".hgsdlc" / "nodes" / "checks" / f"attempt-{attempt}"
    if folder.resolve(strict=True) != folder:
        raise ValueError("unexpected attempt path")
    # Keep direct inbound evidence separate from the run artifacts.
    evidence = root / "receipts" / cwd.name
    evidence.mkdir(parents=True, exist_ok=True)
    with (evidence / f"prompt-{attempt}.txt").open("x", encoding="utf-8") as file:
        file.write(prompt)
    original = next(row.strip() for row in prompt.splitlines() if row.strip() == task)
    answer = json.loads(re.search(r'```text\s*(\{.*?\})\s*```', prompt, re.S)[1])["fields"][0]["value"]
    if answer != "Показать ошибку":
        raise ValueError("unexpected clarification")
    feedback = re.search(r"^Замечание инженера: Assignee instruction:\n(.+)$", prompt, re.M)
    instruction = feedback[1] if feedback else None
    if (attempt, instruction) not in [(1, None), (2, expected)]:
        raise ValueError("missing or unexpected rework instruction")
    report = "# Проверка входных данных\n\nЗаполненное поле → принять значение.\n"
    outputs = {"task.txt": original + "\n", "feedback.txt": "Замечаний пока нет.\n"}
    if instruction:
        outputs["feedback.txt"] = instruction + "\n"
        report += f"\nПустое поле → {answer.lower()}.\n"
    outputs["report.md"] = report
    summary = "Учебный ответ. " + ("Добавлен сценарий для пустого поля." if instruction else "Подготовлен сценарий для заполненного поля.")
    outputs["step-summary.json"] = json.dumps({
        "step_id": "checks", "attempt": attempt, "status": "done", "actions": [summary]
    }, ensure_ascii=False)
    for name, value in outputs.items():
        dest = folder / name
        if dest.is_symlink() or (dest.exists() and dest.stat().st_nlink != 1):
            raise ValueError("unexpected output link")
        dest.write_text(value, encoding="utf-8")
    receipt = {"run": cwd.name, "node": "checks", "attempt": attempt, "session": sid,
               "task": original, "answer": answer, "feedback": instruction,
               "prompt_sha256": sha256(prompt.encode()).hexdigest(),
               "report_sha256": sha256(report.encode()).hexdigest()}
    (evidence / f"receipt-{attempt}.json").write_text(json.dumps(receipt, ensure_ascii=False, indent=2) + "\n")
    send(method="session/update", params={"sessionId": sid, "update": {
        "sessionUpdate": "agent_message_chunk", "content": {"type": "text", "text": summary}}})
    return {"stopReason": "end_turn"}


def handle(method, params):
    if method == "initialize":
        return {"protocolVersion": 1, "agentCapabilities": {},
                "agentInfo": {"name": "academy-test-acp", "version": "1.0.0"}}
    if method == "session/new":
        sid = str(uuid.uuid4())
        sessions[sid] = Path(params["cwd"]).resolve()
        return {"sessionId": sid, "models": {"currentModelId": model, "availableModels": [
            {"modelId": model, "name": "Тестовый исполнитель"}]}}
    sid = params["sessionId"]
    if sid not in sessions:
        raise ValueError("unknown session")
    if method == "qwen/status/session/tasks":
        # No background tasks. The qwen-family client probes this before & after a turn.
        return {"sessionId": sid, "v": 1, "tasks": []}
    if method == "session/set_model" and params["modelId"] == model:
        return {}
    if method == "session/prompt":
        return turn(sid, "".join(item["text"] for item in params["prompt"] if item["type"] == "text"))
    raise ValueError("unsupported operation")


for line in sys.stdin:
    message = json.loads(line)
    if "id" not in message:
        continue
    try:
        send(id=message["id"], result=handle(message["method"], message.get("params", {})))
    except Exception as error:
        print(type(error).__name__, str(error)[:150], file=sys.stderr, flush=True)
        send(id=message["id"], error={"code": -32602, "message": "Test fixture rejected the input"})
