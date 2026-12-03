"""Import the 15 teaching specimens from Zenodo using bounded HTTP ranges."""
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from pathlib import Path
from urllib.error import URLError
from urllib.request import Request, urlopen
from zipfile import ZipFile
import json
import re
import struct
import time
import xml.etree.ElementTree as ET
import zlib

ROOT = Path(__file__).resolve().parents[1] / "public" / "cases" / "h690"
RECORD = "https://zenodo.org/api/records/21553799"
ARCHIVE = RECORD + "/files/Daxinzhuang-18K.zip/content"
PAIRS = "expert_confirmed_physical_refit_pairs.xlsx"
NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
LAYERS = [
    ["JD00076", "JD01256", "JD01191", "JD00042", "JD00217"],
    ["JD02083", "JD02396", "JD01107", "JD01240", "JD01402"],
    ["JD13918", "JD00412", "JD02017", "JD02132", "JD13923"],
]
POSITIONS = [(-1.35, 0.15, "B2"), (1.5, -0.86, "D1"), (-1.83, -1.28, "A1"),
             (1.36, 1.3, "D3"), (0.05, -1.43, "C1")]


def fetch(url, size, byte_range=None):
    headers = {"User-Agent": "Tanfang-course-case/1.0", "Accept-Encoding": "identity"}
    if byte_range:
        first, last = byte_range
        headers["Range"] = f"bytes={first}-{last}"
        url += f"?range={first}-{last}"
    for attempt in range(5):
        try:
            with urlopen(Request(url, headers=headers), timeout=23) as response:
                if byte_range and (response.status != 206 or not
                        response.headers.get("Content-Range", "").startswith(f"bytes {first}-{last}/")):
                    raise ValueError("Server did not honor bounded range")
                data = response.read(size + 1)
                if len(data) > size or (byte_range and len(data) != size):
                    raise ValueError("Unexpected response size")
                return data
        except (URLError, OSError, ValueError) as exc:
            if attempt == 4:
                raise
            print(f"Retry {attempt + 1}: {str(exc)[:125]}", flush=True)
            time.sleep(attempt + 1)


def ranged(start, end):
    return fetch(ARCHIVE, end - start + 1, (start, end))


def index_zip(length):
    base = length - 256
    tail = ranged(base, length - 1)
    end = tail.rfind(b"PK\x05\x06")
    if end < 20:
        raise ValueError("Missing ZIP64 directory")
    offset = struct.unpack_from("<Q", tail, end - 12)[0]
    record = tail[offset - base:] if offset >= base else ranged(offset, offset + 55)
    signature, _, _, _, _, _, _, _, size, start = struct.unpack_from("<4sQ2H2I4Q", record)
    if signature != b"PK\x06\x06" or size > 12_000_000:
        raise ValueError("Invalid ZIP64 directory")
    data = ranged(start, start + size - 1)
    entries = {}
    pos = 0
    while pos + 46 <= len(data):
        row = struct.unpack_from("<4s6H3I5H2I", data, pos)
        if row[0] != b"PK\x01\x02":
            raise ValueError("Invalid central directory header")
        name_len, extra_len, comment_len = row[10:13]
        name = data[pos + 46:pos + 46 + name_len].decode("utf-8" if row[3] & 2048 else "cp437")
        relative = row[16]
        if relative == 0xffffffff:
            extra = data[pos + 46 + name_len:pos + 46 + name_len + extra_len]
            i = 0
            while i + 4 <= len(extra):
                tag, count = struct.unpack_from("<HH", extra, i)
                if tag == 1:
                    cursor = i + 4 + 8 * (row[9] == 0xffffffff) + 8 * (row[8] == 0xffffffff)
                    relative = struct.unpack_from("<Q", extra, cursor)[0]
                    break
                i += 4 + count
        if name and not name.endswith("/"):
            entries[name.rsplit("/", 1)[-1].upper()] = (relative, row[8], row[9], row[4], row[7])
        pos += 46 + name_len + extra_len + comment_len
    return entries


def unpack(entry):
    offset, compressed, size, method, crc = entry
    data = ranged(offset, offset + compressed + 400)
    header = struct.unpack_from("<4s5H3I2H", data)
    if header[0] != b"PK\x03\x04":
        raise ValueError("Invalid local header")
    start = 30 + header[-2] + header[-1]
    content = data[start:start + compressed]
    content = zlib.decompress(content, -15) if method == 8 else content
    if len(content) != size or zlib.crc32(content) != crc:
        raise ValueError("Source entry failed CRC verification")
    return content


def sheet(data):
    with ZipFile(BytesIO(data)) as book:
        shared = []
        if "xl/sharedStrings.xml" in book.namelist():
            shared = ["".join(t.text or "" for t in item.iter(NS + "t"))
                      for item in ET.fromstring(book.read("xl/sharedStrings.xml"))]
        with book.open("xl/worksheets/sheet1.xml") as file:
            for _, row in ET.iterparse(file, events=("end",)):
                if row.tag != NS + "row":
                    continue
                cells = {}
                for cell in row.findall(NS + "c"):
                    val = cell.findtext(NS + "v", default="")
                    if cell.get("t") == "s":
                        val = shared[int(val)]
                    if cell.get("t") == "inlineStr":
                        val = "".join(t.text or "" for t in cell.iter(NS + "t"))
                    cells[re.sub(r"\d", "", cell.get("r"))] = val.strip()
                yield int(row.get("r")), cells
                row.clear()


def write_json(name, data):
    (ROOT / name).write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def main():
    info = json.loads(fetch(RECORD, 200000))
    length = next(f["size"] for f in info["files"] if f["key"] == "Daxinzhuang-18K.zip")
    index = index_zip(length)
    meta_entry = next(e for name, e in index.items() if name.endswith("SHERD_METADATA.XLSX"))
    chosen = {key for layer in LAYERS for key in layer}
    rows = {r["A"]: r for _, r in sheet(unpack(meta_entry)) if r.get("A") in chosen}
    if set(rows) != chosen:
        raise ValueError("Missing selected specimen in source table")
    pair_file = fetch("https://zenodo.org/records/21553799/files/" + PAIRS + "?download=1", 100000)
    pairs = []
    for number, r in sheet(pair_file):
        ids = [r.get(c) for c in "ABC" if r.get(c) in chosen]
        if len(ids) > 1:
            pairs.append({"ids": ids, "sourceRow": number})
    if len(pairs) != 3:
        raise ValueError(f"Review selected pair relations: {pairs}")
    print("Confirmed source rows", pairs, flush=True)
    (ROOT / "photos").mkdir(parents=True, exist_ok=True)
    specimens, originals, photos = [], {}, {}
    for layer, ids in enumerate(LAYERS, 1):
        for slot, key in enumerate(ids):
            r = rows[key]
            photo_ids = [r.get("D", ""), r.get("E", "")]
            if not all(re.fullmatch(r"JD_?\d+", s, re.I) for s in photo_ids):
                raise ValueError(f"Missing or ambiguous images: {key} {photo_ids}")
            paths = ["photos/" + p.upper() + ".jpg" for p in photo_ids]
            for source, target in zip(photo_ids, paths):
                photos[target] = index[source.upper() + ".JPG"]
            layer_no = re.search(r"Layer_(\d+)", r["G"], re.I)
            if layer_no is None:
                raise ValueError(f"Unresolved layer: {key} {r['G']}")
            x, z, grid = POSITIONS[slot]
            if layer == 3:
                x, z = -x, -z
                grid = ["D2", "B3", "E3", "B1", "C3"][slot]
            specimens.append({"id": key, "part": r.get("B", ""), "vessel": r.get("C", ""),
                              "archiveLayer": int(layer_no[1]), "exterior": paths[0], "interior": paths[1],
                              "spot": {"layer": layer, "grid": grid, "x": x, "z": z}})
            originals[key] = {"part": r.get("B", ""), "vessel": r.get("C", ""), "exterior": photo_ids[0],
                              "interior": photo_ids[1], "context": r["G"]}
    def save_photo(item):
        path, entry = item
        target = ROOT / path
        if target.exists() and zlib.crc32(target.read_bytes()) == entry[-1]:
            return
        raw = unpack(entry)
        if not raw.startswith(b"\xff\xd8") or not raw.endswith(b"\xff\xd9"):
            raise ValueError("Invalid JPEG " + path)
        target.write_bytes(raw)
        print(path, flush=True)
    with ThreadPoolExecutor(max_workers=3) as executor:
        list(executor.map(save_photo, photos.items()))
    metadata = info["metadata"]
    write_json("case.json", {"id": "h690", "version": 1, "mainPair": LAYERS[0][:1] + LAYERS[2][:1],
        "source": {"title": metadata["title"], "doi": "https://doi.org/10.5281/zenodo.21553799",
                   "license": metadata["license"]["id"], "licenseUrl": "https://creativecommons.org/licenses/by/4.0/",
                   "authors": [a["name"] for a in metadata["creators"]]},
        "specimens": specimens, "pairs": pairs})
    write_json("source-records.json", {"record": 21553799, "version": metadata.get("version"),
        "specimens": originals, "verifiedRows": pairs,
        "crc32": {p: f"{e[-1]:08x}" for p, e in photos.items()}})
    (ROOT / PAIRS).write_bytes(pair_file)
    print(f"{len(specimens)} specimens, {len(photos)} verified original photographs", flush=True)


if __name__ == "__main__":
    main()
