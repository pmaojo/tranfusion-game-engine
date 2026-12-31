#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
if [ -x /workspace/.blood-0.0.25/blood ]; then
    export PATH="/workspace/.blood-0.0.25:/workspace/.clang19/usr/lib/llvm-19/bin:$PATH"
    export LD_LIBRARY_PATH="/workspace/.clang19/usr/lib/x86_64-linux-gnu${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
    export XDG_CACHE_HOME=/workspace/.cache-blood
fi
mkdir -p target
blood build tranfusion.main -o target/tranfusion
