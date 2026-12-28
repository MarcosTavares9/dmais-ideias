// O Tailwind roda como plugin do PostCSS, depois do Sass, para o @apply funcionar nos arquivos .scss.
export default {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};
