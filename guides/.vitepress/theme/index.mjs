import DefaultTheme from 'vitepress/theme';
import Layout from './Layout.vue';
import NpmLink from './NpmLink.vue';
import './ask.css';
import './home.css';

export default {
  extends: DefaultTheme,
  Layout,
  enhanceApp: ({ app }) => app.component('NpmLink', NpmLink),
};
