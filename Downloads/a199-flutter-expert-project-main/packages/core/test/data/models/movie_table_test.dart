import 'package:ditonton/data/models/movie_table.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../dummy_data/dummy_objects.dart';

void main() {
  group('MovieTable', () {
    test('should support value equality (Equatable)', () {
      const other = MovieTable(
        id: 1,
        title: 'title',
        posterPath: 'posterPath',
        overview: 'overview',
      );

      expect(other, testMovieTable);
      expect(other.hashCode, testMovieTable.hashCode);
    });

    test('should return correct props', () {
      expect(
        testMovieTable.props,
        [1, 'title', 'posterPath', 'overview'],
      );
    });

    group('fromEntity', () {
      test('should create MovieTable correctly from MovieDetail entity', () {
        final result = MovieTable.fromEntity(testMovieDetail);
        expect(result, testMovieTable);
      });
    });

    group('fromMap', () {
      test('should create MovieTable correctly from map', () {
        final result = MovieTable.fromMap(testMovieMap);
        expect(result, testMovieTable);
      });

      test('should allow null values in map', () {
        const map = <String, dynamic>{
          'id': 3,
          'title': null,
          'posterPath': null,
          'overview': null,
        };

        final result = MovieTable.fromMap(map);

        expect(
          result,
          const MovieTable(
            id: 3,
            title: null,
            posterPath: null,
            overview: null,
          ),
        );
      });
    });

    group('toJson', () {
      test('should return a proper json map', () {
        final result = testMovieTable.toJson();

        expect(result, const <String, dynamic>{
          'id': 1,
          'title': 'title',
          'posterPath': 'posterPath',
          'overview': 'overview',
        });
      });

      test('should include nulls when fields are null', () {
        const tableWithNulls = MovieTable(
          id: 4,
          title: null,
          posterPath: null,
          overview: null,
        );

        final result = tableWithNulls.toJson();

        expect(result, const <String, dynamic>{
          'id': 4,
          'title': null,
          'posterPath': null,
          'overview': null,
        });
      });
    });

    group('toEntity', () {
      test('should convert MovieTable to Movie watchlist entity', () {
        final result = testMovieTable.toEntity();
        expect(result, testWatchlistMovie);
      });
    });
  });
}
