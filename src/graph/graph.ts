/**
 * A graph whose nodes are identified by number, as used by the pathfinding
 * searches: neighbors reachable from a node, the cost of traversing an edge, a
 * heuristic estimate of the remaining cost to a goal, and the list of all node
 * ids.
 */
export interface Graph {
    /* Returns the reachable neighbors of this location */
    getNeighbors(node: number): number[];
    /* Returns the cost to go from the node to its neighbor */
    travelCost(node: number, neighbor: number): number;
    /* Returns the cost to go from the node to the goal */
    goalHeuristic(node: number, goal: number): number;
    nodes: number[];
}
