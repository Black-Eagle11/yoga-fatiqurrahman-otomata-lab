import 'dart:async';

import 'package:ditonton/data/models/movie_table.dart';
import 'package:ditonton/data/models/tv_table.dart';
import 'package:sqflite/sqflite.dart';

class DatabaseHelper {
  static DatabaseHelper? _instance;
  static Database? _database;

  DatabaseHelper._internal();

  factory DatabaseHelper() => _instance ??= DatabaseHelper._internal();

  // Table names
  static const String _tblWatchlistMovie = 'watchlist';
  static const String _tblWatchlistTv = 'watchlist_tv';

  // Bump version biar onUpgrade kepanggil untuk user yang sudah punya db v1
  static const int _dbVersion = 2;

  Future<Database> get database async {
    _database ??= await _initDb();
    return _database!;
  }

  Future<Database> _initDb() async {
    final path = await getDatabasesPath();
    final databasePath = '$path/ditonton.db';

    return openDatabase(
      databasePath,
      version: _dbVersion,
      onCreate: _onCreate,
      onUpgrade: _onUpgrade,
    );
  }

  Future<void> _onCreate(Database db, int version) async {
    await _createMovieWatchlistTable(db);
    await _createTvWatchlistTable(db);
  }

  Future<void> _onUpgrade(Database db, int oldVersion, int newVersion) async {
    // Dari v1 -> v2: tambah tabel watchlist_tv
    if (oldVersion < 2) {
      await _createTvWatchlistTable(db);
    }
  }

  Future<void> _createMovieWatchlistTable(Database db) async {
    await db.execute('''
      CREATE TABLE IF NOT EXISTS $_tblWatchlistMovie (
        id INTEGER PRIMARY KEY,
        title TEXT,
        overview TEXT,
        posterPath TEXT
      );
    ''');
  }

  Future<void> _createTvWatchlistTable(Database db) async {
    await db.execute('''
      CREATE TABLE IF NOT EXISTS $_tblWatchlistTv (
        id INTEGER PRIMARY KEY,
        name TEXT,
        overview TEXT,
        posterPath TEXT
      );
    ''');
  }

  // =========================
  // MOVIE WATCHLIST
  // =========================
  Future<int> insertWatchlist(MovieTable movie) async {
    final db = await database;
    return db.insert(_tblWatchlistMovie, movie.toJson());
  }

  Future<int> removeWatchlist(MovieTable movie) async {
    final db = await database;
    return db.delete(
      _tblWatchlistMovie,
      where: 'id = ?',
      whereArgs: [movie.id],
    );
  }

  Future<Map<String, dynamic>?> getMovieById(int id) async {
    final db = await database;
    final results = await db.query(
      _tblWatchlistMovie,
      where: 'id = ?',
      whereArgs: [id],
    );
    return results.isNotEmpty ? results.first : null;
  }

  Future<List<Map<String, dynamic>>> getWatchlistMovies() async {
    final db = await database;
    return db.query(_tblWatchlistMovie);
  }

  Future<int> insertWatchlistTv(TvTable tv) async {
    final db = await database;
    return db.insert(_tblWatchlistTv, tv.toJson());
  }

  Future<int> removeWatchlistTv(TvTable tv) async {
    final db = await database;
    return db.delete(
      _tblWatchlistTv,
      where: 'id = ?',
      whereArgs: [tv.id],
    );
  }

  Future<Map<String, dynamic>?> getTvById(int id) async {
    final db = await database;
    final results = await db.query(
      _tblWatchlistTv,
      where: 'id = ?',
      whereArgs: [id],
    );
    return results.isNotEmpty ? results.first : null;
  }

  Future<List<Map<String, dynamic>>> getWatchlistTv() async {
    final db = await database;
    return db.query(_tblWatchlistTv);
  }
}
