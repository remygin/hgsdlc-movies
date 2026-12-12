"""Small offline protocol check. Does not launch HGSDLC or exercise its gates."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
from uuid import uuid4

if not __debug__:
    raise RuntimeError("Run this check without -O")

fixture = Path(__file__).resolve().parent
feedback = "Добавь сценарий проверки пустого поля и укажи ожидаемый результат"
task = "Подготовь сценарий проверки заполненного поля."


def exercise(root, attempt, note, valid, answer="Показать ошибку"):
    work = root / "workspace" / str(uuid4())
    relative = f".hgsdlc/nodes/checks/attempt-{attempt}"
    folder = work / relative
    folder.mkdir(parents=True)
    data = json.dumps({"fields": [{"value": answer}]}, ensure_ascii=False)
    prompt = f"{task}\n{note}\n```text\n{data}\n```\n{relative}/step-summary.json"
    with subprocess.Popen([sys.executable, "-I", str(fixture / "test-acp.py"), str(root)],
                          stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                          text=True, encoding="utf-8") as process:
        def call(index, method, **params):
            message = {"jsonrpc": "2.0", "id": index, "method": method, "params": params}
            print(json.dumps(message), file=process.stdin, flush=True)
            while True:
                result = json.loads(process.stdout.readline())
                if result.get("method") == "session/update":
                    continue
                assert result["id"] == index
                return result

        assert call(1, "initialize")["result"]["protocolVersion"] == 1
        session = call(2, "session/new", cwd=str(work))["result"]["sessionId"]
        tasks = call(3, "qwen/status/session/tasks", sessionId=session)["result"]
        assert tasks == {"sessionId": session, "v": 1, "tasks": []}
        response = call(4, "session/prompt", sessionId=session, prompt=[{"type": "text", "text": prompt}])
        if valid:
            assert response["result"]["stopReason"] == "end_turn"
            assert (folder / "task.txt").read_text().strip() == task
            assert (folder / "feedback.txt").read_text().strip() == (feedback if attempt == 2 else "Замечаний пока нет.")
            assert json.loads((folder / "step-summary.json").read_text())["attempt"] == attempt
            return (folder / "report.md").read_text()
        assert "error" in response and not (folder / "report.md").exists()


with tempfile.TemporaryDirectory() as temp:
    root = Path(temp).resolve()
    prefix = "Замечание инженера: Assignee instruction:\n"
    before = exercise(root, 1, "", True)
    after = exercise(root, 2, prefix + feedback, True)
    assert "Пустое поле" not in before
    assert after == before + "\nПустое поле → показать ошибку.\n"
    exercise(root, 2, "", False)
    exercise(root, 2, prefix + "Другое замечание", False)
    exercise(root, 1, "", False, answer="Принять значение")
    print("ACP test double: 2 expected outputs, 3 rejected inputs.")
