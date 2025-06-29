import json
import os
import sys

# Ensure the script is called with the correct arguments
if len(sys.argv) != 3:
    print("Usage: python convert_to_markdown.py <input_file_path> <output_dir>")
    sys.exit(1)

# Get the input file path and output directory from command-line arguments
input_file_path = sys.argv[1]
output_dir = sys.argv[2]

# Load JSON data
try:
    with open(input_file_path, 'r') as f:
        data = json.load(f)
except FileNotFoundError:
    print(f"Error: The file {input_file_path} does not exist.")
    sys.exit(1)
except json.JSONDecodeError:
    print(f"Error: Failed to parse JSON from the file {input_file_path}.")
    sys.exit(1)

# Directory to save markdown files
os.makedirs(output_dir, exist_ok=True)

# Convert each entry to a markdown file
for entry in data:
    date = entry['date']
    sections = entry['sections']
    
    md_content = f"# {date}\n\n"
    for section in sections:
        md_content += f"## {section['title']}\n{section['content']}\n\n"
    
    # Save to markdown file
    filename = os.path.join(output_dir, f"{date}.md")
    with open(filename, 'w') as md_file:
        md_file.write(md_content)

print("Markdown files generated successfully.")
