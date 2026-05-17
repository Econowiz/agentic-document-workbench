from typing import Callable, Literal, TypedDict

from app.domains.runs import DemoRun, approve_action, execute_action, prepare_action

ActionTransition = Literal["prepare", "approve", "execute"]


class ActionGraphState(TypedDict):
    run: DemoRun
    actor: str


def run_action_transition_graph(
    run: DemoRun,
    *,
    actor: str,
    transition: ActionTransition,
) -> DemoRun:
    transition_fn = _transition_function(transition)
    try:
        from langgraph.graph import END, START, StateGraph
    except ImportError:
        return transition_fn(run, actor)

    def node(state: ActionGraphState) -> ActionGraphState:
        return {
            "run": transition_fn(state["run"], state["actor"]),
            "actor": state["actor"],
        }

    graph = StateGraph(ActionGraphState)
    graph.add_node(transition, node)
    graph.add_edge(START, transition)
    graph.add_edge(transition, END)
    compiled = graph.compile()
    result = compiled.invoke({"run": run, "actor": actor})
    return result["run"]


def _transition_function(transition: ActionTransition) -> Callable[[DemoRun, str], DemoRun]:
    return {
        "prepare": prepare_action,
        "approve": approve_action,
        "execute": execute_action,
    }[transition]
