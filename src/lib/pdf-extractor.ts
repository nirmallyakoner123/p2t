export async function extractTextFromPDF(file: File): Promise<{ text: string, pages: number }> {
  try {
    // Dynamically import pdfjs-dist so it doesn't break SSR
    const pdfjsLib = await import('pdfjs-dist');
    
    // Specify the worker source
    pdfjsLib.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdfDocument = await loadingTask.promise;
    
    const numPages = pdfDocument.numPages;
    let fullText = '';
    
    for (let pageNum = 1; pageNum <= numPages; pageNum++) {
      const page = await pdfDocument.getPage(pageNum);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        // @ts-ignore
        .map((item) => item.str)
        .join(' ');
      
      fullText += pageText + '\n\n';
    }
    
    return { text: fullText.trim(), pages: numPages };
  } catch (err) {
    console.error('Error extracting text from PDF:', err);
    throw new Error('Failed to extract text from PDF file.');
  }
}
