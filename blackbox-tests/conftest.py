"""Fixtures provision every account through registration and verification HTTP APIs."""
import pytest
from framework.client import API, Factory

@pytest.fixture
def runtime(request):
    runtime = request.config.trainiq_runtime
    if runtime.environment_error:
        pytest.skip("BLOCKED: " + runtime.environment_error)
    return runtime

@pytest.fixture
def api(runtime):
    return API(runtime)

@pytest.fixture
def factory(runtime):
    return Factory(runtime)

@pytest.fixture
def account(factory):
    return factory.verified()

@pytest.fixture
def trained(factory):
    return factory.verified(profile=True)
