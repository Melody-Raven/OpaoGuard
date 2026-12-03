#!/usr/bin/env ruby
# Dump a VX .rvdata file to YAML, auto-defining missing RPG::* classes so that
# old Ruby 1.8 Marshal blobs load under modern Ruby.
# usage: ruby dump2.rb <file.rvdata>   (expects dump_rgss.rb in cwd)
require 'yaml'
eval(IO.read('dump_rgss.rb'))

def dyn_load(data)
  loop do
    begin
      return Marshal.load(data)
    rescue ArgumentError => e
      m = e.message.match(/undefined class\/module ([\w:]+)/)
      raise unless m
      obj = Object
      m[1].split('::').each do |part|
        obj.const_set(part, Class.new) unless obj.const_defined?(part)
        obj = obj.const_get(part)
      end
    end
  end
end

obj = dyn_load(File.binread(ARGV[0]))
File.write('dump.yml', obj.to_yaml)
puts "ok #{obj.class}"
