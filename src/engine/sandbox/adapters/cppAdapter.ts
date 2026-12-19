import type { LanguageAdapter } from '../types';
import { transpileCLikeSource, validateDelimitersAndQuotes } from './cLikeBase';

export const cppAdapter: LanguageAdapter = {
  id: 'cpp',
  label: 'C++',
  syntaxLang: 'cpp',
  validateSyntax: (source) => validateDelimitersAndQuotes(source, '//'),
  exampleCode: `#include <iostream>
#include <vector>
using namespace std;

int maxValue(const vector<int>& arr) {
  int best = arr[0];
  for (size_t i = 1; i < arr.size(); ++i) {
    if (arr[i] > best) best = arr[i];
  }
  return best;
}

int main() {
  cout << "Max = " << maxValue(input.arr) << endl;
  return 0;
}`,
  transpileToJs: (source) =>
    transpileCLikeSource(source, {
      stripStdPrefix: true,
      unwrapOuterClass: false,
      extraTransform: (line) => {
        let out = line;
        if (/^\s*cout\s*<</.test(out)) {
          const parts = out
            .replace(/^\s*cout\s*<<\s*/, '')
            .replace(/;?\s*$/, '')
            .split('<<')
            .map((s) => s.trim())
            .filter((s) => s && s !== 'endl' && s !== "'\\n'" && s !== '"\\n"');
          out = parts.length > 0 ? `log("" + (${parts.join(') + (')}));` : '// cout';
        }
        return out
          .replace(/\bINT_MAX\b/g, 'Infinity')
          .replace(/\bINT_MIN\b/g, '-Infinity')
          .replace(/unordered_map<[^>]+>\s+([A-Za-z_]\w*)\s*;/g, 'const $1 = {};')
          .replace(/vector<[^>]+>\s+([A-Za-z_]\w*)\s*=\s*\{([^}]*)\}\s*;/g, 'const $1 = [$2];')
          .replace(/vector<[^>]+>\s+([A-Za-z_]\w*)\s*\(([^,)]+),\s*([^)]+)\)\s*;/g, 'const $1 = Array($2).fill($3);')
          .replace(/vector<[^>]+>\s+([A-Za-z_]\w*)\s*\(([^)]+)\)\s*;/g, 'const $1 = Array($2).fill(0);')
          .replace(/vector<[^>]+>\s+([A-Za-z_]\w*)\s*;/g, 'const $1 = [];')
          .replace(/return\s*\{([^}]*)\}\s*;/g, 'return [$1];');
      },
    }),
};
