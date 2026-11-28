#!/bin/sh
# Rebuilds public/Mrinal_Gupta_Resume.pdf from docs/resume/resume.html using headless Chrome.
cd "$(dirname "$0")/../.." || exit 1
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --disable-gpu --no-pdf-header-footer \
  --virtual-time-budget=8000 --print-to-pdf="public/Mrinal_Gupta_Resume.pdf" "file://$PWD/docs/resume/resume.html"
