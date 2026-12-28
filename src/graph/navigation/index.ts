/**
 * Navigation meshes and pathfinding.
 *
 * @module graph/navigation
 */
import { isArray } from "lib0/array";
import { BinaryHeap } from "../BinaryHeap";
import { Graph } from "../graph";

const buildPath = (
    start: number,
    goal: number,
    cameFrom: Map<number, number>,
) => {
    const path = [];
    let node: number | undefined = goal;
    path.push(node);
    while (node !== start) {
        node = cameFrom.get(node);
        if (node == undefined) return null;
        path.push(node);
    }
    return path.reverse();
};

/**
 * Find a path from start to goal by exploring neighbors through a queue
 * frontier.
 *
 * @param graph - The graph to search.
 * @param start - The start node.
 * @param goal - The goal node.
 * @returns The node ids from start to goal inclusive, or null if the goal was
 *   not reached.
 */
export const breadthFirstSearch = (
    graph: Graph,
    start: number,
    goal: number,
) => {
    const frontier = [];
    frontier.push(start);

    const cameFrom = new Map<number, number>();
    cameFrom.set(start, start);

    while (frontier.length) {
        const current = frontier.shift();

        if (current === goal) break;

        // TODO: Remove non-null assertion
        for (const next of graph.getNeighbors(current!)) {
            if (!cameFrom.has(next)) {
                frontier.push(next);
                // TODO: Remove non-null assertion
                cameFrom.set(next, current!);
            }
        }
    }
    return buildPath(start, goal, cameFrom);
};

/**
 * Find the lowest-cost path from start to goal with Dijkstra's algorithm, using
 * the graph's travelCost for each edge.
 *
 * @param graph - The graph to search.
 * @param start - The start node.
 * @param goal - The goal node.
 * @returns The node ids from start to goal inclusive, or null if the goal is
 *   unreachable.
 */
export const dijkstraSearch = (graph: Graph, start: number, goal: number) => {
    interface CostNode {
        cost: number;
        node: number;
    }
    const frontier = new BinaryHeap<CostNode>((a, b) => a.cost < b.cost);
    frontier.insert({ cost: 0, node: start });

    const cameFrom = new Map<number, number>();
    cameFrom.set(start, start);
    const costSoFar = new Map<number, number>();
    costSoFar.set(start, 0);

    while (frontier.length) {
        const current = frontier.remove()?.node;

        if (current === goal) {
            break;
        }

        // TODO: Remove non-null assertion
        for (const next of graph.getNeighbors(current!)) {
            const newCost =
                (costSoFar.get(current!) || 0) +
                graph.travelCost(current!, next);
            if (!costSoFar.has(next) || newCost < costSoFar.get(next)!) {
                costSoFar.set(next, newCost);
                frontier.insert({ cost: newCost, node: next });
                cameFrom.set(next, current!);
            }
        }
    }

    return buildPath(start, goal, cameFrom);
};

/**
 * Find a path from start to goal with A* search, ordering the frontier by the
 * accumulated travelCost plus the graph's goalHeuristic estimate.
 *
 * @param graph - The graph to search.
 * @param start - The start node.
 * @param goal - The goal node.
 * @returns The node ids from start to goal inclusive, or null if the goal is
 *   unreachable.
 */
export const aStarSearch = (graph: Graph, start: number, goal: number) => {
    interface CostNode {
        cost: number;
        node: number;
    }
    const frontier = new BinaryHeap<CostNode>((a, b) => a.cost < b.cost);
    frontier.insert({ cost: 0, node: start });

    const cameFrom = new Map<number, number>();
    cameFrom.set(start, start);
    const costSoFar = new Map<number, number>();
    costSoFar.set(start, 0);

    while (frontier.length) {
        const current = frontier.remove()?.node;

        if (current === goal) break;

        // TODO: Remove non-null assertion
        for (const next of graph.getNeighbors(current!)) {
            const newCost =
                (costSoFar.get(current!) || 0) +
                graph.travelCost(current!, next);
            if (!costSoFar.has(next) || newCost < costSoFar.get(next)!) {
                costSoFar.set(next, newCost);
                frontier.insert({
                    cost: newCost + graph.goalHeuristic(next, goal),
                    node: next,
                });
                cameFrom.set(next, current!);
            }
        }
    }

    return buildPath(start, goal, cameFrom);
};

/**
 * Collect every node reachable from the start node(s) through nodes the
 * predicate accepts; rejected nodes are neither collected nor traversed
 * through.
 *
 * @param graph - The graph to fill.
 * @param start - The start node, or several start nodes. An array passed here
 *   is consumed (popped empty) by the fill.
 * @param predicate - Which nodes may be filled; defaults to everything.
 * @returns The filled node ids, in the order they were first reached.
 */
export const floodFill = (
    graph: Graph,
    start: number | number[],
    predicate: (node: number) => boolean = () => true,
) => {
    const stack = isArray(start) ? start : [start];
    const fill: Set<number> = new Set();
    while (stack.length) {
        const node = stack.pop()!;
        if (!predicate(node)) continue;
        // Fill
        fill.add(node);
        for (const neighbor of graph.getNeighbors(node)) {
            // If not filled and fillable
            if (!fill.has(neighbor) && predicate(neighbor)) {
                // We need to look around nn later
                stack.push(neighbor);
            }
        }
    }
    return [...fill];
};

/**
 * Label each node of a graph with the index of its connected component,
 * numbering components in the order their first node appears in graph.nodes.
 *
 * @param graph - The graph to analyze.
 * @returns A map from node id to component index.
 */
export const buildConnectivityMap = (graph: Graph) => {
    const map: Map<number, number> = new Map();
    let index = 0;
    for (const node of graph.nodes) {
        if (map.get(node) !== undefined) {
            // This node has been processed
            continue;
        }
        // Fill all connected nodes
        for (const fill of floodFill(graph, node)) {
            map.set(fill, index);
        }
        index++;
    }
    return map;
};
