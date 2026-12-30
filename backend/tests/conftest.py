import os
import sys
from pathlib import Path

import pytest

os.environ["MOCK_LLM"] = "true"
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fastapi.testclient import TestClient  # noqa: E402

from app.engine.orchestrator import Orchestrator  # noqa: E402


@pytest.fixture()
def seed_state():
    from app.config import get_settings
    from app.db.store import Store
    import tempfile
    settings = get_settings()
    with tempfile.TemporaryDirectory() as d:
        store = Store(str(Path(d) / "seed.db"))
        Orchestrator(store, None, settings.seed_path)  # noqa: just for load_seed
        yield Orchestrator(store, None, settings.seed_path).load_seed()


@pytest.fixture()
def client(tmp_path):
    from app.main import create_app
    app = create_app(str(tmp_path / "gcc_test.db"))
    with TestClient(app) as c:
        yield c
