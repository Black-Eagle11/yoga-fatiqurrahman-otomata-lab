import 'package:ditonton/common/exception.dart';
import 'package:ditonton/data/datasources/tv_local_data_source.dart';
import 'package:ditonton/data/models/tv_table.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mockito/mockito.dart';

import '../../helpers/test_helper.mocks.dart';

void main() {
  late TvLocalDataSourceImpl dataSource;
  late MockDatabaseHelper mockDatabaseHelper;

  const tTvTable = TvTable(
    id: 1,
    name: 'name',
    posterPath: 'posterPath',
    overview: 'overview',
  );

  const tTvMap = <String, dynamic>{
    'id': 1,
    'name': 'name',
    'posterPath': 'posterPath',
    'overview': 'overview',
  };

  setUp(() {
    mockDatabaseHelper = MockDatabaseHelper();
    dataSource = TvLocalDataSourceImpl(databaseHelper: mockDatabaseHelper);
  });

  group('insertWatchlist', () {
    test('should return success message when insert to database is successful',
        () async {
      // arrange
      when(mockDatabaseHelper.insertWatchlistTv(tTvTable))
          .thenAnswer((_) async => 1);

      // act
      final result = await dataSource.insertWatchlist(tTvTable);

      // assert
      expect(result, 'Added to Watchlist');
      verify(mockDatabaseHelper.insertWatchlistTv(tTvTable)).called(1);
      verifyNoMoreInteractions(mockDatabaseHelper);
    });

    test('should throw DatabaseException when insert to database fails',
        () async {
      // arrange
      when(mockDatabaseHelper.insertWatchlistTv(tTvTable))
          .thenThrow(Exception('DB error'));

      // act
      final call = dataSource.insertWatchlist(tTvTable);

      // assert
      expect(() => call, throwsA(isA<DatabaseException>()));
      verify(mockDatabaseHelper.insertWatchlistTv(tTvTable)).called(1);
    });
  });

  group('removeWatchlist', () {
    test('should return success message when remove from database is successful',
        () async {
      // arrange
      when(mockDatabaseHelper.removeWatchlistTv(tTvTable))
          .thenAnswer((_) async => 1);

      // act
      final result = await dataSource.removeWatchlist(tTvTable);

      // assert
      expect(result, 'Removed from Watchlist');
      verify(mockDatabaseHelper.removeWatchlistTv(tTvTable)).called(1);
      verifyNoMoreInteractions(mockDatabaseHelper);
    });

    test('should throw DatabaseException when remove from database fails',
        () async {
      // arrange
      when(mockDatabaseHelper.removeWatchlistTv(tTvTable))
          .thenThrow(Exception('DB error'));

      // act
      final call = dataSource.removeWatchlist(tTvTable);

      // assert
      expect(() => call, throwsA(isA<DatabaseException>()));
      verify(mockDatabaseHelper.removeWatchlistTv(tTvTable)).called(1);
    });
  });

  group('getTvById', () {
    test('should return TvTable when data is found', () async {
      // arrange
      when(mockDatabaseHelper.getTvById(1)).thenAnswer((_) async => tTvMap);

      // act
      final result = await dataSource.getTvById(1);

      // assert
      expect(result, tTvTable);
      verify(mockDatabaseHelper.getTvById(1)).called(1);
      verifyNoMoreInteractions(mockDatabaseHelper);
    });

    test('should return null when data is not found', () async {
      // arrange
      when(mockDatabaseHelper.getTvById(1)).thenAnswer((_) async => null);

      // act
      final result = await dataSource.getTvById(1);

      // assert
      expect(result, null);
      verify(mockDatabaseHelper.getTvById(1)).called(1);
      verifyNoMoreInteractions(mockDatabaseHelper);
    });
  });

  group('getWatchlistTv', () {
    test('should return list of TvTable from database', () async {
      // arrange
      when(mockDatabaseHelper.getWatchlistTv())
          .thenAnswer((_) async => <Map<String, dynamic>>[tTvMap]);

      // act
      final result = await dataSource.getWatchlistTv();

      // assert
      expect(result, <TvTable>[tTvTable]);
      verify(mockDatabaseHelper.getWatchlistTv()).called(1);
      verifyNoMoreInteractions(mockDatabaseHelper);
    });

    test('should return empty list when database returns empty list', () async {
      // arrange
      when(mockDatabaseHelper.getWatchlistTv())
          .thenAnswer((_) async => <Map<String, dynamic>>[]);

      // act
      final result = await dataSource.getWatchlistTv();

      // assert
      expect(result, <TvTable>[]);
      verify(mockDatabaseHelper.getWatchlistTv()).called(1);
      verifyNoMoreInteractions(mockDatabaseHelper);
    });
  });
}
