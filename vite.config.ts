import { defineConfig } from 'vite';

// GitHub Pages는 https://<user>.github.io/air-guitar/ 아래에서 서비스되므로 자산 경로를 상대 경로로 만든다
export default defineConfig({ base: './' });
