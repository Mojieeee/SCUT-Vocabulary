"""将单文件网页和图标编译为 Windows x64 桌面程序。"""
import argparse
import hashlib
import os
from pathlib import Path
import shutil
import struct
import subprocess
import tempfile


def verify(exe, html):
    data = exe.read_bytes()
    offset = struct.unpack_from("<I", data, 60)[0]
    header = offset + 24
    if (data[:2] != b"MZ" or data[offset:offset + 4] != b"PE\0\0"
            or struct.unpack_from("<H", data, offset + 4)[0] != 0x8664
            or struct.unpack_from("<H", data, header)[0] != 0x20B
            or struct.unpack_from("<H", data, header + 68)[0] != 2):
        raise RuntimeError("生成结果不是 Windows x64 GUI 程序")
    if (b"permonitorv2" not in data or b"\x89PNG\r\n\x1a\n" not in data
            or "SCUT 词汇练习".encode("utf-16le") not in data):
        raise RuntimeError("图标、清单或版本资源缺失")
    for directory in (Path.home(), Path(__file__).resolve().parent):
        for name in (str(directory), directory.as_posix()):
            if any(name.encode(codec) in data for codec in ("utf-8", "utf-16le")):
                raise RuntimeError("输出程序含有构建机的绝对路径")
    if html.read_bytes() not in data:
        raise RuntimeError("嵌入的页面和输入文件不一致")
    print(f"{exe.name}  ·  {len(data):,} 字节  ·  SHA-256 {hashlib.sha256(data).hexdigest()}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("html", type=Path)
    parser.add_argument("icon", type=Path)
    parser.add_argument("output", nargs="?", type=Path, default=Path("SCUT-Vocabulary.exe"))
    args = parser.parse_args()
    app = args.html.resolve(strict=True)
    icon = args.icon.resolve(strict=True)
    output = args.output.resolve()
    if output.suffix.lower() != ".exe" or app.stat().st_size == 0:
        parser.error("请提供非空页面和以 .exe 结尾的输出文件名")
    output.parent.mkdir(parents=True, exist_ok=True)
    root = Path(__file__).resolve().parent
    cache = root / ".cache"
    tmp = cache / "tmp"
    tmp.mkdir(parents=True, exist_ok=True)
    env = dict(os.environ, CGO_ENABLED="0", GOWORK="off", GOTOOLCHAIN="local",
               GOMODCACHE=str(cache / "go/pkg/mod"), GOCACHE=str(cache / "build"),
               GOPATH=str(cache / "go"), TMPDIR=str(tmp), TEMP=str(tmp), TMP=str(tmp))
    for key in ("GOOS", "GOARCH"):
        env.pop(key, None)

    # 使用隔离的临时目录，构建不会覆盖调用方提供的网页或源码。
    with tempfile.TemporaryDirectory(dir=tmp) as folder:
        stage = Path(folder)
        for name in ("go.mod", "go.sum", "main_windows.go", "local.go", "local_test.go", "LICENSES.txt"):
            shutil.copyfile(root / name, stage / name)
        shutil.copyfile(app, stage / "app.html")
        subprocess.run(["go", "test", "-mod=readonly", "."],
                       cwd=stage, env=env, check=True)
        subprocess.run(["go", "run", "-mod=readonly", "./tools/resources", str(icon),
                        str(stage / "app_windows_amd64.syso")], cwd=root, env=env, check=True)
        env.update(GOOS="windows", GOARCH="amd64", GOAMD64="v1")
        target = stage / output.name
        subprocess.run(["go", "build", "-mod=readonly", "-trimpath", "-buildvcs=false",
                        "-ldflags=-H windowsgui -s -w -buildid=", "-o", str(target), "."],
                       cwd=stage, env=env, check=True)
        verify(target, app)
        shutil.copyfile(target, output)
        print(output)


if __name__ == "__main__":
    main()
