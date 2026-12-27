"""Exercise build numbering and catalog recovery without touching real releases."""
from pathlib import Path
import tempfile, sys, unittest
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
import catalog, release

class Builds(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root=Path(tmp.name)
        for module,attr,path in [(release,'DIST',self.root),(catalog,'DIST',self.root),
                                 (catalog,'COUNTERS',self.root/'counts.json')]:
            self.enterContext(patch.object(module,attr,path))

    def previous(self,name,code):
        folder=self.root/'0.3.4'/name/f'b{code}'
        folder.mkdir(parents=True)
        (folder/'SHA256SUMS.txt').write_text('')
        (folder/'test.apk').write_bytes(b'original')
        return folder

    def test_catalog_and_counters(self):
        original=self.previous('RuStore',35)
        self.previous('AndroidTest',13)
        self.previous('YandexGames',2)
        catalog.update()
        self.assertIn('0.3.4/RuStore/b35/test.apk',(self.root/'BUILDS.md').read_text('utf8'))
        original.rename(self.root/'backup')
        for name,expected in [('RuStore',36),('Offline',14),('AndroidTest',14),('YandexGames',3)]:
            self.assertEqual(release.number(dict(folder=name,firstBuild=1)),expected)

    def test_directory_wins_over_stale_counter(self):
        self.previous('Offline',21)
        self.assertEqual(release.number(dict(folder='AndroidTest',firstBuild=12)),22)
        self.assertEqual(release.number(dict(folder='Offline',firstBuild=50)),50)

if __name__=='__main__':unittest.main()
