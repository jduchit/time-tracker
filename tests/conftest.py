"""
Fixtures de pruebas end to end

Levanta un servidor HTTP local con la aplicacion (los modulos ES no cargan desde file://)
y entrega una pagina de Playwright que registra errores de consola y de la politica de seguridad
"""
import functools
import http.server
import pathlib
import threading

import pytest
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".webmanifest": "application/manifest+json"}

    def log_message(self, *args):
        pass


@pytest.fixture(scope="session")
def base_url():
    handler = functools.partial(QuietHandler, directory=str(ROOT))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    yield f"http://127.0.0.1:{server.server_address[1]}/"
    server.shutdown()


@pytest.fixture(scope="session")
def browser():
    with sync_playwright() as p:
        b = p.chromium.launch()
        yield b
        b.close()


class Console:
    def __init__(self):
        self.errors = []
        self.csp = []

    def attach(self, page):
        page.on("pageerror", lambda e: self.errors.append(str(e)))

        def on_console(msg):
            if msg.type != "error":
                return
            (self.csp if "Content Security Policy" in msg.text else self.errors).append(msg.text)

        page.on("console", on_console)


@pytest.fixture
def console():
    return Console()


@pytest.fixture
def make_page(browser, base_url, console):
    contexts = []

    def factory(width=1280, height=900, color_scheme="light"):
        ctx = browser.new_context(viewport={"width": width, "height": height}, color_scheme=color_scheme, accept_downloads=True)
        contexts.append(ctx)
        page = ctx.new_page()
        console.attach(page)
        page.goto(base_url)
        page.wait_for_selector(".msg.bot")
        return page

    yield factory
    for ctx in contexts:
        ctx.close()


PROJECTS = [
    {"id": "banco", "name": "Banco Norte - Migración de datos", "devops": "4521", "aliases": ["banco"], "tasks": [], "active": True},
    {"id": "retail", "name": "Retail Sur - Tablero comercial", "devops": "4600", "aliases": ["retail"], "tasks": [], "active": True},
    {"id": "interno", "name": "Interno - Actividades corporativas", "devops": "", "aliases": ["interno", "daily"], "tasks": ["Daily interno"], "active": True},
]


@pytest.fixture
def app(make_page):
    """Pagina con proyectos de ejemplo cargados"""
    import json

    page = make_page()
    page.evaluate("p => localStorage.setItem('registro-horas.v1.projects', p)", json.dumps(PROJECTS))
    page.reload()
    page.wait_for_selector(".msg.bot")
    return page
