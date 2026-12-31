"""Public projections. Never serialize database rows without an allowlist."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class View(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class Summary(View):
    id: str
    name: str
    updated: int
    sample: bool
    version: int
    pinned: bool
    sample_key: str | None


class ProjectRow(Summary):
    pending: int
    questions: int
    ready: bool


class Home(View):
    owner_id: str
    display_name: str
    organization: str
    link_days: int
    providers: list[str]
    email: str
    projects: list[ProjectRow]
    sample: str
    live: bool
    limit: int
    length: int
    pages: int


class Question(View):
    id: str
    question: str
    impact: str


class ClientView(View):
    name: str
    questions: list[Question]


class Item(View):
    id: str
    title: str
    status: Literal["STATED", "TENTATIVE", "INFERRED", "CONFLICTING"]
    approval: Literal["DRAFT", "CONFIRMED", "SUPERSEDED"]
    reason: str
    location: str
    part: int
    source: str
    start: int
    end: int
    quote: str
    kind: str


class Missing(Question):
    option_a: str | None = None
    option_b: str | None = None
    status: Literal["MISSING"] = "MISSING"
    related: int
    decision: str
    priority: int


class Draft(View):
    name: str
    file: str
    items: list[Item]
    gaps: list[Missing]


class WorkspaceProject(Summary):
    revision: int
    draft: Draft | dict[str, dict] = Field(default_factory=dict)


class Record(View):
    id: str
    created: int


class Document(Record):
    name: str
    size: int
    parts: list[dict[str, str]]
    provider: str
    checksum: str


class Invite(Record):
    expires: int
    revoked: int | None


class Response(Record):
    link: str | None
    kind: str
    before: str
    after: str
    version: int
    target: str
    state: str


class Version(Record):
    number: int
    actor: str
    snapshot: Draft


class Event(Record):
    actor: str
    action: str
    detail: dict


class Workspace(View):
    project: WorkspaceProject
    sources: list[Document]
    links: list[Invite]
    proposals: list[Response]
    versions: list[Version]
    events: list[Event]
