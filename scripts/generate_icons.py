# scripts/generate_icons.py
import os
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance
import numpy as np

SOURCE_PATH = 'C:/Users/ARASH/.gemini/antigravity/brain/7758f952-4ba9-4177-bf83-d827968d2c70/.user_uploaded/media_1791751906702_82a49587.jpg'
BRANDING_DIR = os.path.abspath('resources/branding')
os.makedirs(BRANDING_DIR, exist_ok=True)

# 1. Load source image
source_img = Image.open(SOURCE_PATH).convert('RGB')
w, h = source_img.size  # 1024, 1024

# 2. Generate a 4x supersampled mask for ultra-smooth antialiased edges
SCALE = 4
mask_hi = Image.new('L', (w * SCALE, h * SCALE), 0)
draw_hi = ImageDraw.Draw(mask_hi)

# Bounding box b=50, radius=200 in original space -> scaled by 4
B = 50 * SCALE
R = 200 * SCALE
draw_hi.rounded_rectangle([B, B, w * SCALE - B, h * SCALE - B], radius=R, fill=255)

# Downsample mask with high quality Lanczos filter
mask = mask_hi.resize((w, h), Image.Resampling.LANCZOS)

# 3. Create RGBA master with clean alpha
master_rgba = Image.new('RGBA', (w, h), (0, 0, 0, 0))
master_rgba.paste(source_img, (0, 0))
master_rgba.putalpha(mask)

# Save master PNG
master_png_path = os.path.join(BRANDING_DIR, 'stagewizard-icon-1024.png')
master_rgba.save(master_png_path, 'PNG')
print(f'Saved: {master_png_path}')

# 4. Standard 512x512 and 256x256 app PNGs
icon_512 = master_rgba.resize((512, 512), Image.Resampling.LANCZOS)
icon_512_path = os.path.join(BRANDING_DIR, 'stagewizard-icon-512.png')
icon_512.save(icon_512_path, 'PNG')

icon_256 = master_rgba.resize((256, 256), Image.Resampling.LANCZOS)
icon_png_path = os.path.join(BRANDING_DIR, 'stagewizard-icon.png')
icon_256.save(icon_png_path, 'PNG')
print(f'Saved: {icon_png_path}')

# 5. Build multi-resolution Windows ICO
# Standard Windows icon sizes
ico_sizes = [(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]
ico_images = []

for s in ico_sizes:
    # Resize with Lanczos
    resized = master_rgba.resize(s, Image.Resampling.LANCZOS)
    
    # At small sizes (16, 24, 32), slight unsharp mask enhances crispness at Windows scaling
    if s[0] <= 32:
        # Enhance contrast slightly so the SW monogram pops on the taskbar
        enhancer = ImageEnhance.Contrast(resized)
        resized = enhancer.enhance(1.15)
        # Apply gentle sharpness filter
        resized = resized.filter(ImageFilter.UnsharpMask(radius=1.0, percent=120, threshold=3))
        
    ico_images.append(resized)

ico_path = os.path.join(BRANDING_DIR, 'stagewizard-icon.ico')
master_rgba.save(ico_path, format='ICO', sizes=ico_sizes)
print(f'Saved: {ico_path} with sizes {[s[0] for s in ico_sizes]}')

# 6. Create high-contrast Tray Icon (stagewizard-tray.png)
# Tray icon is typically displayed at 16x16 / 24x24 / 32x32 in Windows taskbar system notification area.
# For tray, we crop the illuminated SW monogram area so it is prominent and legible!
# Let's crop the central monogram area and make it high contrast.
crop_box = (150, 200, 880, 850) # central SW ribbon
tray_crop = master_rgba.crop(crop_box)
tray_square = Image.new('RGBA', (750, 750), (0, 0, 0, 0))
tray_square.paste(tray_crop, ((750 - (880-150)) // 2, (750 - (850-200)) // 2))

tray_32 = tray_square.resize((32, 32), Image.Resampling.LANCZOS)
enhancer_c = ImageEnhance.Contrast(tray_32)
tray_32 = enhancer_c.enhance(1.25)
enhancer_b = ImageEnhance.Brightness(tray_32)
tray_32 = enhancer_b.enhance(1.1)

tray_path = os.path.join(BRANDING_DIR, 'stagewizard-tray.png')
tray_32.save(tray_path, 'PNG')
print(f'Saved: {tray_path}')

# Also copy to build/ directory if needed for electron-builder buildResources
BUILD_DIR = os.path.abspath('build')
os.makedirs(BUILD_DIR, exist_ok=True)
icon_256.save(os.path.join(BUILD_DIR, 'icon.png'), 'PNG')
master_rgba.save(
    os.path.join(BUILD_DIR, 'icon.ico'),
    format='ICO',
    sizes=ico_sizes
)
print('Copied icon assets to build/ for electron-builder.')
