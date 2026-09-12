require 'webrick'
require 'json'

port = 8080
root = File.expand_path(File.dirname(__FILE__))

server = WEBrick::HTTPServer.new(
  Port: port,
  DocumentRoot: root,
  AccessLog: [],
  Logger: WEBrick::Log.new(nil, WEBrick::Log::WARN)
)

# SPA fallback handler for booth and gallery paths
server.mount_proc '/' do |req, res|
  file_path = File.join(root, req.path)
  
  if File.file?(file_path)
    # Serve static file directly
    res.body = File.read(file_path)
    res['Content-Type'] = WEBrick::HTTPUtils.mime_type(file_path, WEBrick::HTTPUtils::DefaultMimeTypes)
  else
    # SPA fallback to index.html
    index_file = File.join(root, 'index.html')
    if File.file?(index_file)
      res.body = File.read(index_file)
      res['Content-Type'] = 'text/html'
    else
      res.status = 404
      res.body = 'Not Found'
    end
  end
end

trap('INT') { server.shutdown }
trap('TERM') { server.shutdown }

puts "Photobooth Platform & Local Agent v2.0 running at http://localhost:#{port}"
server.start
