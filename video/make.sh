# data -> score -> frames (4 workers) -> mp4
cd "$(dirname "$0")"; S=$(date +%s); rm -rf fr; node data.mjs && python3 audio.py
for i in 0 1 2 3; do node render.mjs fr $i 4 | grep -v Driver & done; wait
ffmpeg -v error -y -framerate 30 -i fr/%04d.jpg -i score.wav -af "loudnorm=I=-14:TP=-1.5:LRA=7,aresample=48000" -c:v libx264 -preset slow -crf 22 -maxrate 24M -bufsize 48M -pix_fmt yuv420p -vf "scale=in_range=pc:out_range=tv:out_color_matrix=bt709" -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -c:a aac -b:a 192k -shortest -movflags +faststart baro-never.mp4
echo "total $(( $(date +%s)-S )) s"; ls -la baro-never.mp4
