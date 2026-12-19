import type { DpAlgorithmStep, LiveConceptDefinition } from '@/engine/trace/studioTypes';

export const coinChangeDpConcept: LiveConceptDefinition = {
  id: 'coinChangeDp',
  paramLabel: 'Target Amount',
  minParam: 4,
  maxParam: 11,
  defaultParam: 7,
  code: {
    ts: [
      'function coinChange(coins: number[], amount: number): number {',
      '  const dp = Array(amount + 1).fill(Infinity); dp[0] = 0;',
      '  for (let a = 1; a <= amount; a++) {',
      '    for (const c of coins) {',
      '      if (a - c >= 0) {',
      '        dp[a] = Math.min(dp[a], 1 + dp[a - c]);',
      '      }',
      '    }',
      '  }',
      '  return dp[amount] === Infinity ? -1 : dp[amount];',
      '}',
    ],
    py: [
      'def coin_change(coins: list[int], amount: int) -> int:',
      '  dp = [inf] * (amount + 1); dp[0] = 0',
      '  for a in range(1, amount + 1):',
      '    for c in coins:',
      '      if a - c >= 0:',
      '        dp[a] = min(dp[a], 1 + dp[a - c])',
      '  # end if',
      '  # end coins',
      '  # end amount',
      '  return -1 if dp[amount] == inf else dp[amount]',
    ],
    cpp: [
      'int coinChange(vector<int>& coins, int amount) {',
      '  vector<int> dp(amount + 1, INT_MAX); dp[0] = 0;',
      '  for (int a = 1; a <= amount; a++) {',
      '    for (int c : coins) {',
      '      if (a - c >= 0 && dp[a - c] != INT_MAX) {',
      '        dp[a] = min(dp[a], 1 + dp[a - c]);',
      '      }',
      '    }',
      '  }',
      '  return dp[amount] == INT_MAX ? -1 : dp[amount];',
      '}',
    ],
    java: [
      'int coinChange(int[] coins, int amount) {',
      '  int[] dp = new int[amount + 1]; Arrays.fill(dp, amount + 1); dp[0] = 0;',
      '  for (int a = 1; a <= amount; a++) {',
      '    for (int c : coins) {',
      '      if (a - c >= 0) {',
      '        dp[a] = Math.min(dp[a], 1 + dp[a - c]);',
      '      }',
      '    }',
      '  }',
      '  return dp[amount] > amount ? -1 : dp[amount];',
      '}',
    ],
    pseudo: [
      'fn coinChange(coins, amount):',
      '  dp[0..amount] = Infinity; dp[0] = 0',
      '  for a = 1 to amount:',
      '    for each c in coins:',
      '      if a - c >= 0:',
      '        dp[a] = min(dp[a], 1 + dp[a - c])',
      '      end if',
      '    end for',
      '  end for',
      '  return dp[amount] (or -1 if Infinity)',
    ],
  },
  generateTrace: (param) => {
    const amount = Math.max(4, Math.min(11, Math.round(param)));
    const coins = [1, 3, 4];
    const dp: Array<number | null> = Array(amount + 1).fill(null);
    dp[0] = 0;

    const steps: DpAlgorithmStep[] = [];
    let transitions = 0;

    const push = (
      op: string,
      line: number,
      message: string,
      opts: {
        activeAmount: number;
        activeCoin?: number | null;
        dependencyAmount?: number | null;
        locals?: Record<string, string | number | boolean>;
        expressionEval?: string;
      }
    ) => {
      steps.push({
        kind: 'dp',
        stepIndex: steps.length,
        op,
        line,
        message,
        expressionEval: opts.expressionEval,
        locals: opts.locals ?? {},
        coins,
        amount,
        dp: [...dp],
        activeAmount: opts.activeAmount,
        activeCoin: opts.activeCoin ?? null,
        dependencyAmount: opts.dependencyAmount ?? null,
        metrics: {
          items: [
            { label: 'Coins', value: coins.length, tone: 'memo' },
            { label: 'Transitions', value: transitions, tone: 'active' },
            { label: 'Best dp[N]', value: dp[amount] ?? -1, tone: 'returned' },
          ],
        },
      });
    };

    push('EVAL', 2, `Initialize dp[0] = 0 and dp[1..${amount}] = ∞`, {
      activeAmount: 0,
      locals: { coins: '[1,3,4]', amount },
      expressionEval: 'dp[0] = 0',
    });

    for (let a = 1; a <= amount; a++) {
      push('EVAL', 3, `Solve subproblem for amount a = ${a}`, {
        activeAmount: a,
        locals: { a, 'dp[a]': dp[a] ?? '∞' },
      });

      for (const c of coins) {
        if (a - c >= 0) {
          transitions += 1;
          const prev = dp[a - c];
          const cand = prev === null ? null : 1 + prev;
          const curr = dp[a];
          const improved = cand !== null && (curr === null || cand < curr);
          if (improved) {
            dp[a] = cand;
          }
          push(
            improved ? 'WRITE' : 'COMPARE',
            6,
            improved
              ? `Use coin ${c}: dp[${a}] = min(${curr ?? '∞'}, 1 + dp[${a - c}]) = ${dp[a]}`
              : `Try coin ${c}: 1 + dp[${a - c}] (${cand ?? '∞'}) does not beat dp[${a}] (${curr ?? '∞'})`,
            {
              activeAmount: a,
              activeCoin: c,
              dependencyAmount: a - c,
              locals: { a, c, 'a-c': a - c, 'dp[a]': dp[a] ?? '∞' },
              expressionEval: `1 + dp[${a - c}] = ${cand ?? '∞'}`,
            }
          );
        }
      }
    }

    push('COMPLETE', 10, `Optimal coins for amount ${amount}: ${dp[amount] ?? -1}`, {
      activeAmount: amount,
      locals: { amount, answer: dp[amount] ?? -1 },
      expressionEval: `dp[${amount}] = ${dp[amount] ?? -1}`,
    });

    return steps;
  },
};
