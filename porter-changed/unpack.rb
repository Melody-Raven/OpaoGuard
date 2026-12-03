#!/usr/bin/env ruby
# Extract a standard RGSSAD v1 archive (RPG Maker VX .rgss2a).
# usage: ruby unpack.rb <Game.rgss2a> <outdir>
require 'gnosis'
require 'fileutils'

archive = Gnosis::Archive.new(ARGV[0])
out = ARGV[1]
archive.contents.each do |f|
  path = File.join(out, f)
  FileUtils.mkdir_p(File.dirname(path))
  File.binwrite(path, archive.decrypt(f))
end
puts "extracted #{archive.size} files to #{out}"
