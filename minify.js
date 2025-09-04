const sharp = require('sharp');
const fs = require('fs');
const path = require('path');
const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// Function to ask questions
function askQuestion(query) {
  return new Promise(resolve => rl.question(query, resolve));
}

// Main function to run the script
async function main() {
  try {
    // Ask for input and output directories
    const inputDir = await askQuestion('Enter input directory path: ');
    const outputDir = await askQuestion('Enter output directory path: ');
    
    console.log(`\nProcessing images from: ${inputDir}`);
    console.log(`Saving WebP images to: ${outputDir}\n`);
    
    // Validate input directory exists
    if (!fs.existsSync(inputDir)) {
      console.error(`Error: Input directory "${inputDir}" does not exist`);
      return;
    }
    
    // Create output directory if it doesn't exist
    if (!fs.existsSync(outputDir)) {
      console.log(`Creating output directory: ${outputDir}`);
      fs.mkdirSync(outputDir, { recursive: true });
    }
    
    // Get all files in the directory
    const files = fs.readdirSync(inputDir);
    
    // Filter for image files
    const imageFiles = files.filter(file => {
      const ext = path.extname(file).toLowerCase();
      return ['.jpg', '.jpeg', '.png'].includes(ext);
    });
    
    if (imageFiles.length === 0) {
      console.log('No image files (JPG, JPEG, PNG) found in the input directory.');
      return;
    }
    
    console.log(`Found ${imageFiles.length} image files to process.\n`);
    
    // Process each image
    let completed = 0;
    let errors = 0;
    
    for (const file of imageFiles) {
      const ext = path.extname(file).toLowerCase();
      const inputPath = path.join(inputDir, file);
      const outputPath = path.join(outputDir, path.basename(file, ext) + '.webp');
      
      try {
        console.log(`Converting: ${file}`);
        await sharp(inputPath)
          .webp({ quality: 80 })
          .toFile(outputPath);
        
        console.log(`✓ Successfully converted to ${path.basename(outputPath)}`);
        completed++;
      } catch (err) {
        console.error(`✗ Error processing ${file}: ${err.message}`);
        errors++;
      }
      
      console.log(''); // Empty line for better readability
    }
    
    // Print summary
    console.log('--- Summary ---');
    console.log(`Total images: ${imageFiles.length}`);
    console.log(`Successfully converted: ${completed}`);
    console.log(`Failed: ${errors}`);
    
  } catch (error) {
    console.error('An unexpected error occurred:', error);
  } finally {
    rl.close();
  }
}

// Run the script
main();
