# Classes

## ai

### `DecisionNode`
One node of a decision tree, testing the named attribute. Children are added
by value, by predicate, or by weight (weighted children are picked at random
in proportion to their weights and cannot be mixed with the other kinds); a
node with no children is a leaf whose attribute is the evaluation result.
```ts
constructor(attribute: string): DecisionNode
```
**Methods:**
- `addValueNode(value: any, attribute: string): DecisionNode`
- `addPredicateNode(predicate: Predicate, attribute: string): DecisionNode`
- `addWeightNode(weight: any, attribute: string): DecisionNode`
- `evaluate(answers: any, random: RandomSource): string`
- `assert(_value: any): boolean`

### `DecisionTree`
A decision tree: evaluate(answers, random) walks from the root, at each node
following the child matching answers[attribute] (or a weighted random child),
and returns the leaf's attribute string.
```ts
constructor(attribute: string): DecisionTree
```
**Properties:**
- `root: DecisionNode`
**Methods:**
- `evaluate(answers: any, random: RandomSource): string`

### `Rule`
A rule of a RuleSystem: when its predicate holds for the system, its do()
runs. Rules execute in ascending salience order (sv), so lower salience runs
first.
```ts
constructor(predicate: Predicate, salience: number): Rule
```
**Properties:**
- `sv: number`
- `predicate: Predicate` — Decides, from the system, whether the rule fires.
**Methods:**
- `do(system: RuleSystem): void`

### `RuleSystem`
A forward-chaining rule system over graded facts. Facts are asserted and
retracted by grade, clamped to [0, 1]; execute() runs every rule whose
predicate holds, in ascending salience order, and rules may assert or retract
facts that later rules then see.
```ts
constructor(): RuleSystem
```
**Methods:**
- `addRuleExecutingAction(predicate: Predicate, action: Action, salience: number): void` — Adds a rule which runs an action if its predicate evaluates to true.
- `addRuleAssertingFact(predicate: Predicate, fact: string, grade: number, salience: number): void` — Add a rule which asserts a fact if its predicate evaluates to true.
- `addRuleRetractingFact(predicate: Predicate, fact: string, grade: number, salience: number): void` — Add a rule which retracts a fact if its predicate evaluates to true.
- `addRule(rule: Rule): void` — Add a custom rule.
- `removeAllRules(): void` — Removes all rules.
- `execute(): void` — Executes all rules for which the predicate evaluates to true.
- `assert(fact: string, grade: number): void` — Asserts a fact.
- `retract(fact: string, grade: number): void` — Retracts a fact.
- `reset(): void` — Resets the facts to empty state.

### `StateMachine`
A finite state machine
```ts
constructor(states: string[]): StateMachine
```
**Methods:**
- `enterState(name: string): void` — Make the machine enter a state
- `didUpdate(): void`
- `didDraw(): void`
- `onStateEnter(name: string, cb: EnterCallback): void` — Set a callback for when the machine enters a state
- `onStateUpdate(name: string, cb: WhileInStateCallback): void` — Set a callback for when the machine updates while in a state
- `onStateDraw(name: string, cb: WhileInStateCallback): void` — Set a callback for when the machine draws while in a state
- `onStateExit(name: string, cb: ExitCallback): void` — Set a callback for when the machine exits a state
- `onStateTransition(from: string, to: string, cb: TransitionCallback): void` — Set a callback for when the machine transitions from one state to the
other state
