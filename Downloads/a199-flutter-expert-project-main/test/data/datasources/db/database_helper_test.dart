import 'package:ditonton/data/datasources/db/database_helper.dart';
import 'package:ditonton/data/models/movie_table.dart';
import 'package:ditonton/data/models/tv_table.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

void main() {
  late DatabaseHelper databaseHelper;

  const tMovie = MovieTable(
    id: 1,
    title: 'Movie',
    posterPath: 'poster',
    overview: 'overview',
  );

  const tTv = TvTable(
    id: 2,
    name: 'TV',
    posterPath: 'poster',
    overview: 'overview',
  );

  setUpAll(() {
    // penting biar sqflite jalan di test
    sqfliteFfiInit();
    databaseFactory = databaseFactoryFfi;
  });

  setUp(() async {
    databaseHelper = DatabaseHelper();

    // reset DB tiap test biar bersih
    final db = await databaseHelper.database;
    await db.delete('watchlist');
    await db.delete('watchlist_tv');
  });

  group('Movie Watchlist', () {
    test('insertWatchlist should insert movie', () async {
      final result = await databaseHelper.insertWatchlist(tMovie);
      expect(result, greaterThan(0));
    });

    test('getMovieById should return movie when exists', () async {
      await databaseHelper.insertWatchlist(tMovie);

      final result = await databaseHelper.getMovieById(1);

      expect(result!['id'], 1);
      expect(result['title'], 'Movie');
    });

    test('getMovieById should return null when not exists', () async {
      final result = await databaseHelper.getMovieById(999);
      expect(result, null);
    });

    test('getWatchlistMovies should return list of movies', () async {
      await databaseHelper.insertWatchlist(tMovie);

      final result = await databaseHelper.getWatchlistMovies();

      expect(result.length, 1);
      expect(result.first['id'], 1);
    });

    test('removeWatchlist should delete movie', () async {
      await databaseHelper.insertWatchlist(tMovie);

      final result = await databaseHelper.removeWatchlist(tMovie);

      expect(result, greaterThan(0));

      final check = await databaseHelper.getMovieById(1);
      expect(check, null);
    });
  });

  group('TV Watchlist', () {
    test('insertWatchlistTv should insert tv', () async {
      final result = await databaseHelper.insertWatchlistTv(tTv);
      expect(result, greaterThan(0));
    });

    test('getTvById should return tv when exists', () async {
      await databaseHelper.insertWatchlistTv(tTv);

      final result = await databaseHelper.getTvById(2);

      expect(result!['id'], 2);
      expect(result['name'], 'TV');
    });

    test('getTvById should return null when not exists', () async {
      final result = await databaseHelper.getTvById(999);
      expect(result, null);
    });

    test('getWatchlistTv should return list of tv', () async {
      await databaseHelper.insertWatchlistTv(tTv);

      final result = await databaseHelper.getWatchlistTv();

      expect(result.length, 1);
      expect(result.first['id'], 2);
    });

    test('removeWatchlistTv should delete tv', () async {
      await databaseHelper.insertWatchlistTv(tTv);

      final result = await databaseHelper.removeWatchlistTv(tTv);

      expect(result, greaterThan(0));

      final check = await databaseHelper.getTvById(2);
      expect(check, null);
    });
  });
}
