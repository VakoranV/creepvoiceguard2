module.exports = {
  apps: [
    {
      name: 'creep-voiceguard-2',
      cwd: __dirname,
      script: './src/index.js',
      interpreter: 'node',
      watch: false,
      autorestart: true,
      restart_delay: 3000,
      max_restarts: 999,
      min_uptime: '10s',
      max_memory_restart: '350M',
      kill_timeout: 5000,
      env: {
        NODE_ENV: 'production'
      },
      error_file: './logs/pm2-error.log',
      out_file: './logs/pm2-output.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss'
    }
  ]
};
