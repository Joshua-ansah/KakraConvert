# KakraConvert

A simple and efficient Node.js tool to convert image files (JPG, JPEG, PNG) to WebP format for better web performance and smaller file sizes.

## Features

- 🖼️ Converts JPG, JPEG, and PNG images to WebP format
- 📁 Batch processing of entire directories
- 🎯 Interactive command-line interface
- 📊 Progress tracking and conversion summary
- 🔧 Configurable output quality (currently set to 80%)
- 📂 Automatic output directory creation
- ✅ Error handling and validation

## Prerequisites

- Node.js (version 12 or higher)
- npm (Node Package Manager)

## Installation

1. Clone this repository:
```bash
git clone https://github.com/Joshua-ansah/KakraConvert.git
cd KakraConvert
```

2. Install dependencies:
```bash
npm install
```

## Usage

Run the script using Node.js:

```bash
node minify.js
```

The script will prompt you for:
1. **Input directory path**: The folder containing your original images
2. **Output directory path**: Where you want the converted WebP images to be saved

### Example
```
Enter input directory path: /home/user/photos
Enter output directory path: /home/user/photos-webp
```

## Supported Formats

- **Input**: JPG, JPEG, PNG
- **Output**: WebP

## Configuration

The script is currently configured with:
- **Quality**: 80% (adjustable in the code)
- **Format**: WebP

To modify the quality setting, edit the `minify.js` file and change the quality value:
```javascript
.webp({ quality: 80 }) // Change 80 to your desired quality (1-100)
```

## Output

The script provides real-time feedback including:
- Number of images found
- Conversion progress for each file
- Success/failure status for each conversion
- Final summary with total conversions and errors

### Sample Output
```
Processing images from: /home/user/photos
Saving WebP images to: /home/user/photos-webp

Found 5 image files to process.

Converting: photo1.jpg
✓ Successfully converted to photo1.webp

Converting: photo2.png
✓ Successfully converted to photo2.webp

--- Summary ---
Total images: 5
Successfully converted: 5
Failed: 0
```

## Benefits of WebP Format

- **Smaller file sizes**: 25-50% smaller than JPEG/PNG
- **Better compression**: Superior lossless and lossy compression
- **Web optimized**: Faster loading times for websites
- **Wide browser support**: Supported by all modern browsers

## Error Handling

The script includes comprehensive error handling for:
- Invalid input directories
- File processing errors
- Permission issues
- Unexpected errors

## Dependencies

- **sharp**: High-performance image processing library for Node.js

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is open source and available under the [MIT License](LICENSE).

## Author

**Joshua Ansah** - [GitHub Profile](https://github.com/Joshua-ansah)

## Support

If you encounter any issues or have questions, please [open an issue](https://github.com/Joshua-ansah/KakraConvert/issues) on GitHub.

---

⭐ If you find this tool helpful, please consider giving it a star on GitHub!
