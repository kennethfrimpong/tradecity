"""Package the reviewed plugin in the API container only."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import sys
src=Path(__file__).resolve().parents[1]/'integrations/woocommerce/tradecity-commerce'
out=Path(sys.argv[1])
files='tradecity-commerce.php settings.php markets.php catalog.php sales.php studio.php studio.css studio.js README.md'.split()
with ZipFile(out,'w') as archive:
    for name in files:
        info=ZipInfo('tradecity-commerce/'+name)
        info.external_attr=0o100644 << 16
        archive.writestr(info,(src/name).read_bytes(),compress_type=ZIP_DEFLATED)
