// Adds starter Library books — well-known programming books that their
// authors publish free online.
//
// Unlike seed.js, this never deletes anything: it only inserts, and only
// when the resources table is empty — so it's safe to run against the live
// database. Run with: npm run seed:library
const connectDB = require("./config/db");
const prisma = require("./config/prisma");
const { input } = require("./utils/model");

const books = [
  // DSA
  {
    title: "Algorithms",
    author: "Jeff Erickson",
    description: "A complete university algorithms textbook — recursion, dynamic programming, graphs and more.",
    category: "DSA",
    url: "https://jeffe.cs.illinois.edu/teaching/algorithms/",
  },
  {
    title: "Open Data Structures",
    author: "Pat Morin",
    description: "Lists, trees, heaps, hashing and graphs explained with clear code and analysis.",
    category: "DSA",
    url: "https://opendatastructures.org/",
  },
  {
    title: "Problem Solving with Algorithms and Data Structures using Python",
    author: "Brad Miller & David Ranum",
    description: "Interactive book that teaches DSA in Python with runnable examples.",
    category: "DSA",
    url: "https://runestone.academy/ns/books/published/pythonds/index.html",
  },
  // Machine Learning
  {
    title: "Mathematics for Machine Learning",
    author: "Deisenroth, Faisal & Ong",
    description: "Linear algebra, calculus and probability — the maths you need before ML.",
    category: "Machine Learning",
    url: "https://mml-book.github.io/",
  },
  {
    title: "Dive into Deep Learning",
    author: "Zhang, Lipton, Li & Smola",
    description: "Interactive deep-learning book with runnable code for every chapter.",
    category: "Machine Learning",
    url: "https://d2l.ai/",
  },
  {
    title: "Neural Networks and Deep Learning",
    author: "Michael Nielsen",
    description: "A beginner-friendly explanation of how neural networks really learn.",
    category: "Machine Learning",
    url: "http://neuralnetworksanddeeplearning.com/",
  },
  // Generative AI
  {
    title: "Understanding Deep Learning",
    author: "Simon J. D. Prince",
    description: "Modern deep learning including transformers, diffusion models and generative AI.",
    category: "Generative AI",
    url: "https://udlbook.github.io/udlbook/",
  },
  {
    title: "Speech and Language Processing",
    author: "Dan Jurafsky & James H. Martin",
    description: "The classic NLP textbook, now covering large language models and transformers.",
    category: "Generative AI",
    url: "https://web.stanford.edu/~jurafsky/slp3/",
  },
  // Data Science
  {
    title: "Python Data Science Handbook",
    author: "Jake VanderPlas",
    description: "NumPy, Pandas, Matplotlib and scikit-learn in one practical guide.",
    category: "Data Science",
    url: "https://jakevdp.github.io/PythonDataScienceHandbook/",
  },
  {
    title: "An Introduction to Statistical Learning",
    author: "James, Witten, Hastie & Tibshirani",
    description: "The go-to book for regression, classification and resampling methods.",
    category: "Data Science",
    url: "https://www.statlearning.com/",
  },
  // Cybersecurity
  {
    title: "Security Engineering",
    author: "Ross Anderson",
    description: "How to build systems that stay dependable in the face of attacks.",
    category: "Cybersecurity",
    url: "https://www.cl.cam.ac.uk/~rja14/book.html",
  },
  {
    title: "The Linux Command Line",
    author: "William Shotts",
    description: "From shell basics to writing scripts — essential for security work.",
    category: "Cybersecurity",
    url: "https://linuxcommand.org/tlcl.php",
  },
  // Full Stack
  {
    title: "Eloquent JavaScript",
    author: "Marijn Haverbeke",
    description: "A modern introduction to JavaScript and programming, with interactive exercises.",
    category: "Full Stack",
    url: "https://eloquentjavascript.net/",
  },
  {
    title: "You Don't Know JS Yet",
    author: "Kyle Simpson",
    description: "Deep dive into how JavaScript actually works — scope, closures, objects and more.",
    category: "Full Stack",
    url: "https://github.com/getify/You-Dont-Know-JS",
  },
  {
    title: "Pro Git",
    author: "Scott Chacon & Ben Straub",
    description: "The official Git book — everything from first commit to branching workflows.",
    category: "Full Stack",
    url: "https://git-scm.com/book/en/v2",
  },
  // Other
  {
    title: "Think Python",
    author: "Allen B. Downey",
    description: "A gentle introduction to programming and Python for complete beginners.",
    category: "Other",
    url: "https://greenteapress.com/wp/think-python-3rd-edition/",
  },
  {
    title: "Automate the Boring Stuff with Python",
    author: "Al Sweigart",
    description: "Practical Python for beginners — automate files, spreadsheets, emails and the web.",
    category: "Other",
    url: "https://automatetheboringstuff.com/",
  },
];

const run = async () => {
  await connectDB();
  const existing = await prisma.resource.count();
  if (existing > 0) {
    console.log(`Library already has ${existing} item(s) — nothing added.`);
  } else {
    // input() applies the same validation/normalization as the API routes.
    const data = books.map((b, i) => input("Resource", { ...b, type: "Book", order: i }));
    const { count } = await prisma.resource.createMany({ data });
    console.log(`Added ${count} books to the library.`);
  }
  await prisma.$disconnect();
  process.exit();
};

run();
