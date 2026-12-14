npx esbuild main.js --bundle --minify --format=iife --legal-comments=inline --outfile=bundle.js --log-level=warning
python3 -c "t=open('template.html').read();j=open('bundle.js').read().replace('</script','<\\\\/script');open('../index.html','w').write(t.replace('/*JS*/',j))"
