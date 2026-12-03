#!/usr/bin/env ruby
# Wrap scripts that call Win32API in `if defined?(Win32API)` so they are skipped
# under mkxp / emscripten (which does not provide Win32API).
# usage: ruby patch_scripts.rb <Scripts.rvdata>
require 'zlib'

path = ARGV[0]
list = Marshal.load(File.binread(path))
patched = 0

list.map! do |id, name, code|
  code = (Zlib::Inflate.inflate(code) rescue code).force_encoding('UTF-8')
  if code.include?('Win32API')
    code = "if defined?(Win32API)\n#{code}\nend\n"
    patched += 1
    puts "patched: #{name}"
  end
  [id, name, Zlib::Deflate.deflate(code)]
end

File.binwrite(path, Marshal.dump(list))
puts "patched #{patched} of #{list.size} scripts"
