import { configDefaults, defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  // 로컬에만 두는 Claude 스킬의 테스트 파일은 돌리지 않는다
  test: { exclude: [...configDefaults.exclude, '.claude/**'] },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
