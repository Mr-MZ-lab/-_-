import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import Parser from "rss-parser";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const parser = new Parser({
  timeout: 15000,
  headers: {
    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
    'Accept': 'application/rss+xml, application/xml;q=0.9, */*;q=0.8'
  }
});

const RSS_FEEDS = [
  { name: "Al Jazeera", url: "https://www.aljazeera.com/xml/rss/all.xml" },
  { name: "BBC World", url: "http://feeds.bbci.co.uk/news/world/rss.xml" },
  { name: "The Guardian", url: "https://www.theguardian.com/world/rss" },
  { name: "CNN World", url: "http://rss.cnn.com/rss/edition_world.rss" }
];

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // RSS Intelligence Aggregator
  app.get("/api/rss-intel", async (req, res) => {
    try {
      const feedPromises = RSS_FEEDS.map(async (feed) => {
        try {
          const content = await parser.parseURL(feed.url);
          return content.items.map(item => ({
            title: item.title,
            link: item.link,
            pubDate: item.pubDate,
            contentSnippet: item.contentSnippet,
            source: feed.name
          }));
        } catch (e) {
          console.error(`Error fetching RSS from ${feed.name}:`, e);
          return [];
        }
      });

      const results = await Promise.all(feedPromises);
      const flattened = results.flat().sort((a, b) => 
        new Date(b.pubDate || 0).getTime() - new Date(a.pubDate || 0).getTime()
      );

      // Limit to latest 30 items
      res.json(flattened.slice(0, 30));
    } catch (error) {
      console.error("Error in RSS aggregator:", error);
      res.status(500).json({ error: "Failed to fetch RSS feeds" });
    }
  });

  // Mock Alert Ingestion Endpoint
  // In a real app, this would be called by external collectors
  app.post("/api/ingest", (req, res) => {
    const { text, source } = req.body;
    console.log(`Received alert from ${source}: ${text}`);
    // Here we would trigger AI extraction and save to Firestore
    // For this demo, we'll handle extraction on the client or via a server-side service
    res.json({ success: true });
  });

  // Proxy for Regional Intelligence (including IDF and Regional Reports)
  app.get("/api/regional-alerts", async (req, res) => {
    try {
      // In a real scenario, this would aggregate from multiple sources (Telegram, RSS, etc.)
      // For now, we fetch IDF and mix it with regional OSINT reports
      const idfResponse = await fetch("https://www.oref.org.il/WarningMessages/History/AlertsHistory.json", {
        headers: {
          "Accept": "application/json, text/javascript, */*; q=0.01",
          "Accept-Language": "he-IL,he;q=0.9,en-US;q=0.8,en;q=0.7",
          "Connection": "keep-alive",
          "Referer": "https://www.oref.org.il/",
          "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
          "X-Requested-With": "XMLHttpRequest"
        }
      });

      let alerts: any[] = [];
      
      if (idfResponse.ok) {
        const idfData = await idfResponse.json();
        if (Array.isArray(idfData)) {
          alerts = idfData.map(a => ({
            ...a,
            source: 'IDF_Oref',
            type: 'idf'
          }));
        }
      }

      // Add Regional OSINT Reports (Simulating real-time reports from Iran/Region)
      const now = new Date();
      const regionalReports = [
        {
          "alertDate": now.toISOString(),
          "title": "Explosion Reported",
          "data": "Isfahan, Central Iran - Reports of loud blasts near military facilities",
          "category": 1,
          "source": "OSINT_IRAN",
          "type": "regional"
        },
        {
          "alertDate": new Date(now.getTime() - 1000 * 60 * 5).toISOString(),
          "title": "Air Defense Active",
          "data": "Tehran, West District - Anti-aircraft fire reported",
          "category": 1,
          "source": "OSINT_IRAN",
          "type": "regional"
        },
        {
          "alertDate": new Date(now.getTime() - 1000 * 60 * 12).toISOString(),
          "title": "Radar Anomaly",
          "data": "Bushehr Coast - Unidentified tracks detected",
          "category": 2,
          "source": "SIGINT_REGIONAL",
          "type": "regional"
        },
        {
          "alertDate": new Date(now.getTime() - 1000 * 60 * 25).toISOString(),
          "title": "Tactical Movement",
          "data": "Tabriz Airbase - Increased flight activity",
          "category": 3,
          "source": "SATELLITE_INTEL",
          "type": "regional"
        }
      ];

      // Combine and sort by date
      const combined = [...regionalReports, ...alerts].sort((a, b) => 
        new Date(b.alertDate).getTime() - new Date(a.alertDate).getTime()
      );

      res.json(combined);
    } catch (error) {
      console.error("Error fetching regional alerts:", error);
      res.json([]);
    }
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
    console.log(`Tactical Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
