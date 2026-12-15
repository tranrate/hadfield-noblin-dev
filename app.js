import Fastify from "fastify";
import { pipeline } from 'stream/promises';
import { createWriteStream } from 'fs';
import path from 'path';
import { uploadsDir, ensureUploadDir } from './utils.js';
import fastifyStatic from "@fastify/static";
import fastifyMariadb from '@melroy89/fastify-mariadb';
import { randomUUID } from 'crypto';

import env from "./config/env.js";
import logger from "./config/logger.js";
import routes from "./routes/routes.js";

const __dirname = import.meta.dirname;

const fastify = Fastify({
  loggerInstance: logger,
});

await fastify.register(routes);

fastify.register(fastifyMariadb, {
  promise: true,
  host: 'srv710.hstgr.io',
  user: 'u152216922_root',
  password: 'fRED!!wine62', 
  database: 'u152216922_hadfieldnoblin',
  connectionLimit: 5,
})

// Register multipart plugin for file uploads
await fastify.register(import('@fastify/multipart'), {
  limits: { fileSize: 10000000 }
});

// Create uploads directory
await ensureUploadDir();

fastify.post('/upload', async (request, reply) => {
  const data = await request.file();
  if (!data) {
    return reply.code(400).send({ error: 'No file uploaded' });
  }
  const filename = data.filename;
  // Create unique filename to prevent conflicts
  const ext = data.filename.substring(data.filename.lastIndexOf('.'));
  const uniqueFilename = `${randomUUID()}${ext}`;
  const filepath = path.join(uploadsDir, uniqueFilename);
  try {
    await pipeline(data.file, createWriteStream(filepath));
    return {
      success: true,
      filename: filename,
      storedFilename: uniqueFilename,
      mimetype: data.mimetype,
      encoding: data.encoding,
      path: filepath
    };
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to save file' });
  }
});

fastify.post('/project', async (request, reply) => {
  const data = { ...request.body };
  try {
    const project = await fastify.mariadb.query(
      'INSERT INTO projects (project_name, created) VALUES (?,  NOW())',
      [data.name]);
    return {
      success: true,
      projectId: Number(project.insertId),
    };
  } catch(err) {
    if (err.errno == 1062 && err.sqlState == 23000) {
      return {
        success: false,
        reason: "Project already exists",
      };
    } else {
      return {
        success: false,
        reason: "Unexpected error",
      };
    };
  };
});

fastify.get('/project.json', async request => {
  return await fastify.mariadb.query(
    'SELECT project_name, id FROM projects'
  );
});

fastify.post('/project-version', async (request, reply) => {
  const data = { ...request.body };
  try {
    const projectVersion = await fastify.mariadb.query(
      'INSERT INTO project_version (project_id, created, slides) VALUES (?,  NOW(), ?)',
      [data.projectId, JSON.stringify(data.slides)]
    );
    return {
      success: true,
      projectVersionId: Number(projectVersion.insertId),
    };
  } catch(err) {
    return {
      success: false,
      reason: "Unexpected error",
    };
  };
});

fastify.get('/project-version/:projectId', async request => {
  return await fastify.mariadb.query(
    'SELECT slides FROM project_version WHERE project_id = ? ORDER BY created DESC LIMIT 1',
    [request.params.projectId]
  );
});

fastify.register(fastifyStatic, {
  root: path.join(__dirname, "public"),
  prefix: "/",
});

// A single route that serves the index.html file,
// `fastify-static` will take care of the rest.
fastify.route({
  method: 'GET',
  path: '/',
  handler: onBundle
})

function onBundle (req, reply) {
  // `.sendFile` is a decorator added by `fastify-static`
  reply.sendFile('wordgard.html')
}

fastify.listen({ port: env.port, host: '0.0.0.0' }, (err, address) => {
  if (err) {
    fastify.log.error(err);
    process.exit(1);
  }
  fastify.log.info(`Hadfield-Noblin website is running in ${env.nodeEnv} mode at ${address}`);
});
