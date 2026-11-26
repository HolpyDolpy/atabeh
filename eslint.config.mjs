import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';

export default defineConfig([
  globalIgnores(['.open-next/**', 'generated/**', 'test-results/**', 'node_modules/**']),
  ...nextVitals,
  {
    // These are existing application patterns that are intentionally kept stable
    // during the Next 16 toolchain upgrade. They are not security findings.
    rules: {
      'react-hooks/immutability': 'off',
      'react-hooks/preserve-manual-memoization': 'off',
      'react-hooks/purity': 'off',
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/static-components': 'off'
    }
  }
]);
