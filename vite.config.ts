import {defineConfig} from 'vite'

const sourceNotice='/*! Remorse Chess · GPL-3.0-or-later · Corresponding source and notices at /source/ */'

export default defineConfig({
  worker:{
    rolldownOptions:{output:{banner:sourceNotice,comments:{legal:true}}},
  },
  build:{
    rollupOptions:{
      input:{main:'index.html',study:'src/study.ts',puzzle:'src/public-puzzle.ts'},
      output:{
        banner:sourceNotice,
        comments:{legal:true},
        entryFileNames:chunk=>['study','puzzle'].includes(chunk.name)?'assets/'+chunk.name+'.js':'assets/[name]-[hash].js',
        assetFileNames:asset=>asset.names.includes('study.css')?'assets/study.css':'assets/[name]-[hash][extname]',
      },
    },
  },
})
