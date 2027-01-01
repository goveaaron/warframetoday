# needs: npm install here, python3 with numpy, and kit/ (pictures from Warframe's official fan kit, not stored in this repo)
cd "$(dirname "$0")"; rm -rf fr-limbo; node limbo-data.mjs && ${PY:-python3} limbo-audio.py && bash build-limbo.sh
for i in 0 1 2 3; do PAGE=limbo node render.mjs fr-limbo $i 4 | grep -v Driver & done; wait
ffmpeg -v error -y -framerate 30 -i fr-limbo/%04d.jpg -i limbo.wav -af "loudnorm=I=-14:TP=-1.5:LRA=7,aresample=48000" -c:v libx264 -preset slow -crf 23 -maxrate 9M -bufsize 18M -pix_fmt yuv420p -vf "scale=in_range=pc:out_range=tv:out_color_matrix=bt709" -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -c:a aac -b:a 192k -shortest -movflags +faststart limbo-prime.mp4; ls -la limbo-prime.mp4
