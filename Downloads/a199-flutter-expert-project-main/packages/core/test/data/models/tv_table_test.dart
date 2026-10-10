import 'package:ditonton/data/models/tv_table.dart';
import 'package:ditonton/domain/entities/tv.dart';
import 'package:ditonton/domain/entities/tv_detail.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  // ===== Dummy objects lokal (biar gak tergantung dummy_objects.dart) =====

  const testTvDetail = TvDetail(
    adult: false,
    backdropPath: '/path.jpg',
    episodeRunTime: [60],
    firstAirDate: '2020-05-05',
    genres: [],
    homepage: 'https://google.com',
    id: 1,
    inProduction: false,
    languages: ['en'],
    lastAirDate: '2020-05-06',
    name: 'name',
    numberOfEpisodes: 10,
    numberOfSeasons: 1,
    originCountry: ['US'],
    originalLanguage: 'en',
    originalName: 'Original Name',
    overview: 'overview',
    popularity: 1.0,
    posterPath: 'posterPath',
    seasons: [],
    status: 'Status',
    tagline: 'Tagline',
    type: 'Scripted',
    voteAverage: 8.0,
    voteCount: 10,
  );

  const testTvTable = TvTable(
    id: 1,
    name: 'name',
    posterPath: 'posterPath',
    overview: 'overview',
  );

  const testTvMap = <String, dynamic>{
    'id': 1,
    'name': 'name',
    'posterPath': 'posterPath',
    'overview': 'overview',
  };

  const testWatchlistTv = Tv.watchlist(
    id: 1,
    name: 'name',
    posterPath: 'posterPath',
    overview: 'overview',
  );

  // ================== TEST ==================

  group('TvTable', () {
    test('should support value equality (Equatable)', () {
      const other = TvTable(
        id: 1,
        name: 'name',
        posterPath: 'posterPath',
        overview: 'overview',
      );

      expect(other, testTvTable);
      expect(other.hashCode, testTvTable.hashCode);
    });

    test('should return correct props', () {
      expect(
        testTvTable.props,
        [1, 'name', 'posterPath', 'overview'],
      );
    });

    group('fromEntity', () {
      test('should create TvTable correctly from TvDetail entity', () {
        final result = TvTable.fromEntity(testTvDetail);
        expect(result, testTvTable);
      });
    });

    group('fromMap', () {
      test('should create TvTable correctly from map', () {
        final result = TvTable.fromMap(testTvMap);
        expect(result, testTvTable);
      });

      test('should allow null values in map', () {
        const map = <String, dynamic>{
          'id': 3,
          'name': null,
          'posterPath': null,
          'overview': null,
        };

        final result = TvTable.fromMap(map);

        expect(
          result,
          const TvTable(
            id: 3,
            name: null,
            posterPath: null,
            overview: null,
          ),
        );
      });
    });

    group('toJson', () {
      test('should return a proper json map', () {
        final result = testTvTable.toJson();

        expect(result, const <String, dynamic>{
          'id': 1,
          'name': 'name',
          'posterPath': 'posterPath',
          'overview': 'overview',
        });
      });

      test('should include nulls when fields are null', () {
        const tableWithNulls = TvTable(
          id: 4,
          name: null,
          posterPath: null,
          overview: null,
        );

        final result = tableWithNulls.toJson();

        expect(result, const <String, dynamic>{
          'id': 4,
          'name': null,
          'posterPath': null,
          'overview': null,
        });
      });
    });

    group('toEntity', () {
      test('should convert TvTable to Tv watchlist entity', () {
        final result = testTvTable.toEntity();
        expect(result, testWatchlistTv);
      });
    });
  });
}
