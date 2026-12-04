import base64
import os

img_path = r'C:\Users\Kamaljit\OneDrive\Desktop\school_website\public\school_logo.jpg'
out_path = r'C:\Users\Kamaljit\OneDrive\Desktop\school_website\src\logo_base64.js'

with open(img_path, 'rb') as f:
    b64 = base64.b64encode(f.read()).decode('utf-8')

with open(out_path, 'w', encoding='utf-8') as f:
    f.write(f'export const SCHOOL_LOGO = "data:image/jpeg;base64,{b64}";\n')

print(f'Successfully generated {out_path} ({len(b64)} chars)')
