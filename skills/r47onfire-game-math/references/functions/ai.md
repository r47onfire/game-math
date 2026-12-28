# Functions

## ai

### `DecisionTree_fromExamples`
Computes a decision tree from example data
```ts
DecisionTree_fromExamples(data: any[][], attributes: string[], outcomes: boolean[]): DecisionTree
```
**Parameters:**
- `data: any[][]` — Example data, a list of columns, where each column contains
  values for an attribute in attributes.
- `attributes: string[]` — The names of the columns.
- `outcomes: boolean[]` — The outcomes for each row.
**Returns:** `DecisionTree`
