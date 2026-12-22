// Each project is a moon orbiting the gas giant in the Project Systems chapter.
export type Project = {
  id: string
  title: string
  summary: string
  stack: string[]
  points: string[]
  /** Headline numbers / facts shown big in the project dossier. */
  highlights: { value: string; label: string }[]
  /** Short category tag. */
  kind: string
  link?: string
  /** Which moon model carries it (see Worlds.tsx). */
  moon: 'moonBarren' | 'moonDark' | 'moonDesert' | 'moonSand' | 'firePlanet'
}

export const projects: Project[] = [
  {
    id: 'docgen',
    title: 'DocGen',
    summary: 'Offline AI document automation for business workflows.',
    stack: ['FastAPI', 'React', 'Electron', 'Ollama', 'SQLite'],
    points: [
      'Desktop app that generates and extracts business documents with local LLMs via Ollama, so data never leaves the device.',
      'Hybrid extraction pipeline: a fine-tuned TinyLLaMA model plus regex-based processing for more reliable field extraction.',
    ],
    kind: 'Desktop AI',
    highlights: [
      { value: 'Local', label: 'LLMs via Ollama, data stays on-device' },
      { value: 'Hybrid', label: 'Fine-tuned TinyLLaMA + regex extraction' },
    ],
    link: 'https://github.com/Doc-Gen-org/G7BVYGUYUGB',
    moon: 'moonDesert',
  },
  {
    id: 'isl',
    title: 'ISL Translator',
    summary: 'Real-time Indian Sign Language to text and speech, in the browser.',
    stack: ['Python', 'PyTorch', 'BiGRU', 'MediaPipe', 'ONNX', 'JavaScript'],
    points: [
      'Recognises 263 Indian Sign Language signs and turns them into English text and speech.',
      '95.9% test accuracy with a bidirectional GRU on MediaPipe landmarks, running in the browser with ONNX Runtime Web.',
    ],
    kind: 'Accessibility · ML',
    highlights: [
      { value: '263', label: 'Signs recognised' },
      { value: '95.9%', label: 'Test accuracy' },
      { value: 'Web', label: 'Runs in the browser via ONNX' },
    ],
    link: 'https://github.com/KBSanchai/ISL-Translator-with-Voice-Generator',
    moon: 'moonBarren',
  },
  {
    id: 'sprinkler',
    title: 'Smart Crop Sprinkler',
    summary: 'Intelligent pesticide and fertiliser sprinkling with computer vision.',
    stack: ['Python', 'Computer Vision', 'Deep Learning', 'IoT'],
    points: [
      'Deep-learning model classifies plant diseases and crop insects and recommends a treatment.',
      'IoT sprinklers spray only where a problem is detected, cutting down blanket spraying.',
    ],
    kind: 'AgriTech · IoT',
    highlights: [
      { value: 'CV', label: 'Disease & insect classification' },
      { value: 'IoT', label: 'Sprays only where needed' },
    ],
    link: 'https://github.com/KBSanchai/crop-insect-classifier',
    moon: 'moonSand',
  },
  {
    id: 'cattle',
    title: 'Cattle Breed Detection',
    summary: 'Identify a cattle breed from a photo, then ask an AI about it.',
    stack: ['Flutter', 'TensorFlow', 'Firebase', 'FastAPI', 'Ollama'],
    points: [
      'Cross-platform Flutter app with a TensorFlow breed classifier served through FastAPI.',
      'RAG chatbot on Ollama (Llama 3.2) answers cattle-related questions with context.',
    ],
    kind: 'Mobile · RAG',
    highlights: [
      { value: 'Photo', label: 'Breed identified from one image' },
      { value: 'RAG', label: 'Llama 3.2 chatbot for cattle questions' },
    ],
    link: 'https://github.com/Sanjay1712KSK/Cattle-Breed-Detection',
    moon: 'moonDark',
  },
  {
    id: 'chatbot',
    title: 'AI Chatbot',
    summary: 'Ask a MySQL database questions in plain English.',
    stack: ['Python', 'Gradio', 'TinyLLaMA', 'MySQL'],
    points: ['Locally hosted Gradio chatbot running TinyLLaMA, connected to MySQL to query stored data in natural language.'],
    kind: 'LLM · Data',
    highlights: [
      { value: 'Plain English', label: 'Questions over MySQL data' },
      { value: 'Local', label: 'Self-hosted TinyLLaMA, no cloud API' },
    ],
    link: 'https://github.com/KBSanchai/LLM-Chatbot-with-MySQL',
    moon: 'firePlanet',
  },
]
