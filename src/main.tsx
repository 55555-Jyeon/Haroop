import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { preloadPages } from './pages';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import '@fontsource/gothic-a1/800.css';
import './styles/global.scss';
import { useAccountStore } from './store/useAccountStore';
import { openOutsideKakao } from './lib/inApp';

// 카카오톡에서 연 링크는 로그인할 수 있는 기본 브라우저로 넘긴다
openOutsideKakao();

// 화면과 별개로 한 번만 연결한다
void useAccountStore.getState().init();

preloadPages();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
