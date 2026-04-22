import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // In-memory storage (from the original Python repo logic)
  const games: Record<string, any> = {};
  const leaderboards: { solo: any[], duo: any[] } = { solo: [], duo: [] };

  const questions = [
    {
      id: 1,
      question: "What is the capital of France?",
      choices: ["Berlin", "Madrid", "Paris", "Rome"],
      answer: "Paris"
    },
    {
      id: 2,
      question: "Which planet is known as the Red Planet?",
      choices: ["Venus", "Mars", "Jupiter", "Saturn"],
      answer: "Mars"
    },
    {
      id: 3,
      question: "What is 2 + 2?",
      choices: ["3", "4", "5", "6"],
      answer: "4"
    },
    {
       id: 4,
       question: "Who painted the Mona Lisa?",
       choices: ["Vincent van Gogh", "Pablo Picasso", "Leonardo da Vinci", "Claude Monet"],
       answer: "Leonardo da Vinci"
    },
    {
       id: 5,
       question: "What is the largest ocean on Earth?",
       choices: ["Atlantic Ocean", "Indian Ocean", "Arctic Ocean", "Pacific Ocean"],
       answer: "Pacific Ocean"
    }
  ];

  // API Routes
  app.post("/api/create", (req, res) => {
    const { name, mode } = req.body;
    const room = Math.random().toString(36).substring(7); // Random room ID
    
    games[room] = {
      players: [name],
      scores: [0],
      current: 0,
      turn: 0,
      mode: mode || 'solo',
      status: mode === 'solo' ? 'active' : 'waiting'
    };

    if (mode === 'duo') {
      games[room].scores = [0, 0];
    }
    
    res.json({ room });
  });

  app.post("/api/join", (req, res) => {
    const { name, room: joinRoom } = req.body;
    const room = joinRoom || "1234";

    if (!games[room]) {
       return res.status(404).json({ error: "Game not found" });
    }

    if (games[room].mode === 'solo') {
      return res.status(400).json({ error: "Cannot join a solo game" });
    }

    if (games[room].players.length < 2 && !games[room].players.includes(name)) {
      games[room].players.push(name);
      if (games[room].players.length === 2) {
        games[room].status = 'active';
      }
    }

    res.json({ message: "Joined room " + room, status: games[room].status, room });
  });

  app.get("/api/state/:room", (req, res) => {
    const { room } = req.params;
    res.json(games[room] || {});
  });

  app.get("/api/questions", (req, res) => {
    res.json(questions);
  });

  app.post("/api/answer", (req, res) => {
    const { room, choice, player } = req.body;
    const game = games[room];

    if (!game) return res.status(404).json({ error: "Game not found" });

    if (game.current >= questions.length || game.status === 'finished') {
      return res.json({ gameOver: true, game });
    }

    // Turn check
    if (game.players[game.turn] !== player) {
      return res.json({ error: "Not your turn", game });
    }

    const currentQ = questions[game.current];
    if (choice === currentQ.answer) {
      game.scores[game.turn] += 1;
    }

    game.current += 1;
    
    if (game.mode === 'duo') {
      game.turn = (game.turn + 1) % game.players.length;
    }

    if (game.current >= questions.length) {
      game.status = 'finished';
      return res.json({ gameOver: true, game });
    }

    res.json(game);
  });

  app.post("/api/submit", (req, res) => {
    const { name, score, mode } = req.body;
    const type = mode === 'duo' ? 'duo' : 'solo';
    leaderboards[type].push({ name, score, date: new Date().toISOString() });
    leaderboards[type].sort((a, b) => b.score - a.score);
    leaderboards[type] = leaderboards[type].slice(0, 10);
    res.json({ message: "Score saved!" });
  });

  app.get("/api/leaderboards", (req, res) => {
    res.json(leaderboards);
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
