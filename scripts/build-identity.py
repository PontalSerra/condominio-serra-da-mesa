"""Gera formatos técnicos da identidade visual, sem redesenhar as artes-mestre.
Requer Python 3 e Pillow. Execute a partir de qualquer pasta.
"""
from pathlib import Path
import base64
from PIL import Image

root = Path(__file__).resolve().parents[1]
assets = root / 'assets'
identity = assets / 'identidade'
masters = {}
for name in ('icone', 'lago', 'canoa'):
    path = identity / f'pontal-{name}.png'
    with Image.open(path) as source:
        if source.width != source.height:
            raise ValueError(f'{path.name}: use a arte quadrada já sem margem externa.')
        masters[name] = source.convert('RGB')

icon = masters['icone']
for size, name in ((16, 'favicon-16.png'), (32, 'favicon-32.png'),
                   (180, 'apple-touch-icon.png'), (192, 'icon-192.png'), (512, 'icon-512.png')):
    icon.resize((size, size), Image.Resampling.LANCZOS).save(assets / name, optimize=True)
icon.resize((256, 256), Image.Resampling.LANCZOS).save(
    assets / 'Pontal_da_Serra.ico', sizes=[(s, s) for s in (16, 24, 32, 48, 64, 128, 256)])
# Espaço interno para a máscara circular dos launchers, com o fundo da marca até a borda.
maskable = Image.new('RGB', (512, 512), '#FFFBF1')
maskable.paste(icon.resize((384, 384), Image.Resampling.LANCZOS), (64, 64))
maskable.save(assets / 'icon-maskable-512.png', optimize=True)
# Mantém compatibilidade com os links antigos ao SVG usando o mesmo desenho oficial.
encoded = base64.b64encode((assets / 'icon-512.png').read_bytes()).decode('ascii')
(assets / 'icon.svg').write_text(
    '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">'
    '<title>Pontal da Serra</title><image width="512" height="512" href="data:image/png;base64,'
    + encoded + '"/></svg>', encoding='utf-8')
for name, width in (('lago', 1024), ('canoa', 720)):
    masters[name].resize((width, width), Image.Resampling.LANCZOS).save(
        identity / f'pontal-{name}.webp', quality=84, method=6)
print('Identidade preparada: favicon, iPhone, PWA, atalho Windows e imagens WebP.')

masters['canoa'].resize((720, 720), Image.Resampling.LANCZOS).save(identity / 'pontal-canoa.jpg', quality=85, optimize=True)

# Nomes novos permitem renovar o cache dos ícones já publicados.
for name in ('favicon-16.png','favicon-32.png','apple-touch-icon.png','icon-192.png','icon-512.png','icon-maskable-512.png','Pontal_da_Serra.ico'):
    source = assets / name
    (assets / (source.stem + '-v0399' + source.suffix)).write_bytes(source.read_bytes())

# Ícone opcional de instalação pessoal, com a mesma arte da abertura.
for size in (180, 192, 512):
    masters['lago'].resize((size, size), Image.Resampling.LANCZOS).save(
        identity / f'lago-{size}.png', optimize=True)
