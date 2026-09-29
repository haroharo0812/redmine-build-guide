# docx-js が出力する ZIP にはディレクトリエントリが含まれる。
# Word が開けない事象を避けるため、ファイルエントリだけで再パックする。
import sys, zipfile, shutil, pathlib

def repack(path: pathlib.Path) -> str:
    src = zipfile.ZipFile(path)
    names = src.namelist()
    dirs = [n for n in names if n.endswith("/")]
    if not dirs:
        src.close()
        return f"skip (no dir entries): {path.name}"
    tmp = path.with_suffix(".repack.tmp")
    with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as dst:
        for info in src.infolist():
            if info.filename.endswith("/"):
                continue
            dst.writestr(info.filename, src.read(info.filename),
                         compress_type=zipfile.ZIP_DEFLATED)
    src.close()
    shutil.move(str(tmp), str(path))
    return f"repacked ({len(dirs)} dir entries removed): {path.name}"

if __name__ == "__main__":
    targets = sys.argv[1:]
    if not targets:
        targets = [str(p) for p in pathlib.Path(__file__).resolve().parent.parent.glob("*.docx")]
    for t in targets:
        print(repack(pathlib.Path(t)))
